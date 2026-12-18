import CryptoKit
import Foundation
import Network

// Only the selected document crosses the wire. Local keys and pairing state stay on device.
struct Packet: Codable {
  let revision: UUID
  let base: UUID?
  let document: Data
  init(_ state: Snapshot) {
    revision = state.revision
    base = state.agreed
    document = state.document
  }
  func resolve(on mac: Snapshot) throws -> Packet {
    if revision == mac.revision { return Packet(mac) }
    if revision == mac.agreed { return Packet(mac) }
    if base == mac.revision || mac.document == Planner.empty && mac.agreed == nil { return self }
    if document == Planner.empty && base == nil { return Packet(mac) }
    if let base, base == mac.agreed, let common = mac.common {
      if revision == base { return Packet(mac) }
      var combined = mac
      let merged = try Self.merge(common, mac.document, document)
      try combined.replace(merged)
      return Packet(combined)
    }
    if try Planner(document).json == Planner(mac.document).json { return Packet(mac) }
    throw Failure.conflict
  }
  // Merge independent fields, days and rows. A delete competing with an edit is a conflict.
  static func merge(_ original: Data, _ local: Data, _ remote: Data) throws -> Planner {
    func same(_ a: Any?, _ b: Any?) -> Bool {
      guard let a, let b else { return a == nil && b == nil }
      return (a as? NSObject)?.isEqual(b) == true
    }
    func combine(_ old: Any?, _ left: Any?, _ right: Any?) throws -> Any? {
      if same(left, right) || same(old, right) { return left }
      if same(old, left) { return right }
      if let l = left as? Object, let r = right as? Object {
        let o = old as? Object ?? [:]
        var result = Object()
        for key in Set(l.keys).union(r.keys) {
          result[key] = try combine(o[key], l[key], r[key])
        }
        return result
      }
      if let l = left as? [Object], let r = right as? [Object] {
        func index(_ rows: [Object]) throws -> (Object, [String]) {
          var map = Object()
          var order = [String]()
          for row in rows {
            guard let id = row["id"] else { throw Failure.conflict }
            let k = String(describing: id)
            guard map[k] == nil else { throw Failure.conflict }
            map[k] = row
            order.append(k)
          }
          return (map, order)
        }
        let (o, _) = try index(old as? [Object] ?? [])
        let (a, order) = try index(l)
        let (b, other) = try index(r)
        return try (order + other.filter { a[$0] == nil }).compactMap {
          try combine(o[$0], a[$0], b[$0])
        }
      }
      throw Failure.conflict
    }
    func parse(_ data: Data) throws -> Any {
      try JSONSerialization.jsonObject(with: Planner(data).json)
    }
    guard let result = try combine(parse(original), parse(local), parse(remote)) else {
      throw Failure.conflict
    }
    return try Planner(JSONSerialization.data(withJSONObject: result))
  }
  func apply(to state: Snapshot) throws -> Snapshot {
    var next = state
    try next.replace(Planner(document))
    next.common = next.document
    next.agreed = revision
    next.revision = revision
    next.lastSync = Date()
    return next
  }
}

final class Exchange {
  private var listener: NWListener?
  private var browser: NWBrowser?
  private var connection: NWConnection?
  private var active = true
  private let key: Data
  private let state: Snapshot
  private let finish: (Result<Snapshot, Error>) -> Void
  private let commit: (Snapshot) throws -> Void
  private let type = "_ritm-plan._tcp"
  private var name: String {
    "Ritm-" + SHA256.hash(data: key).prefix(8).map { String(format: "%02x", $0) }.joined()
  }
  init(
    _ state: Snapshot, key: Data, commit: @escaping (Snapshot) throws -> Void,
    finish: @escaping (Result<Snapshot, Error>) -> Void
  ) {
    self.state = state
    self.key = key
    self.commit = commit
    self.finish = finish
  }
  func stop() {
    active = false
    browser?.cancel()
    listener?.cancel()
    connection?.cancel()
  }
  private func fail(_ error: Error = Failure.offline) {
    guard active else { return }
    stop()
    finish(.failure(error))
  }
  func start(host: Bool) throws {
    let params = NWParameters.tcp
    params.prohibitedInterfaceTypes = [.cellular]
    if host {
      let service = try NWListener(using: params)
      listener = service
      service.service = .init(name: name, type: type)
      service.newConnectionHandler = { [weak self] link in self?.connect(link, host: true) }
      service.stateUpdateHandler = { [weak self] status in if case .failed = status { self?.fail() }
      }
      service.start(queue: .main)
    } else {
      let search = NWBrowser(for: .bonjour(type: type, domain: nil), using: params)
      browser = search
      search.browseResultsChangedHandler = { [weak self] results, _ in
        guard let self else { return }
        for r in results {
          if case .service(let name, _, _, _) = r.endpoint, name == self.name {
            self.connect(NWConnection(to: r.endpoint, using: .tcp), host: false)
            break
          }
        }
      }
      search.start(queue: .main)
    }
    DispatchQueue.main.asyncAfter(deadline: .now() + 60) { [weak self] in self?.fail() }
  }
  func connect(_ link: NWConnection, host: Bool) {
    guard active, connection == nil else {
      link.cancel()
      return
    }
    connection = link
    link.start(queue: .main)
    if host {
      let challenge = Cipher.secret()
      send(challenge)
      read { session, body in
        let plaintext = try Cipher.open(
          body, session.key, "request" + challenge.base64EncodedString())
        guard plaintext.count >= 32 else { throw Failure.invalid }
        let purpose = "response" + plaintext.prefix(32).base64EncodedString()
        let remote = try JSONDecoder().decode(Packet.self, from: plaintext.dropFirst(32))
        do {
          let winner = try remote.resolve(on: session.state)
          let next = try winner.apply(to: session.state)
          let reply = try Cipher.seal(JSONEncoder().encode(winner), session.key, purpose)
          try session.commit(next)
          session.send(reply) { s in
            s.stop()
            s.finish(.success(next))
          }
        } catch Failure.conflict {
          session.send(try Cipher.seal(Data(), session.key, purpose)) { $0.fail(Failure.conflict) }
        }
      }
    } else {
      read { session, challenge in
        guard challenge.count == 32 else { throw Failure.invalid }
        let nonce = Cipher.secret()
        let request = try nonce + JSONEncoder().encode(Packet(session.state))
        session.send(
          try Cipher.seal(request, session.key, "request" + challenge.base64EncodedString()))
        session.read { s, body in
          let plain = try Cipher.open(body, s.key, "response" + nonce.base64EncodedString())
          guard !plain.isEmpty else { throw Failure.conflict }
          let next = try JSONDecoder().decode(Packet.self, from: plain).apply(to: s.state)
          try s.commit(next)
          s.stop()
          s.finish(.success(next))
        }
      }
    }
  }
  private func send(_ data: Data, done: @escaping (Exchange) -> Void = { _ in }) {
    var size = UInt32(data.count).bigEndian
    connection?.send(
      content: Data(bytes: &size, count: 4) + data,
      completion: .contentProcessed { [weak self] error in
        guard let self, self.active else { return }
        if error != nil { self.fail() } else { done(self) }
      })
  }
  private func read(_ block: @escaping (Exchange, Data) throws -> Void) {
    receive(4) { s, header in
      let count = header.reduce(0) { $0 * 256 + Int($1) }
      guard (1...24_000_000).contains(count) else { throw Failure.invalid }
      s.receive(count, block)
    }
  }
  private func receive(_ length: Int, _ block: @escaping (Exchange, Data) throws -> Void) {
    connection?.receive(minimumIncompleteLength: length, maximumLength: length) {
      [weak self] data, _, _, error in
      guard let self, self.active else { return }
      guard error == nil, let data, data.count == length else {
        self.fail()
        return
      }
      do { try block(self, data) } catch { self.fail(error) }
    }
  }
}

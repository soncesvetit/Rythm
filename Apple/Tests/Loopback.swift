import Foundation
import Network

// Exercise real framing, encryption and retry with no Bonjour or access to the LAN.
func loopback(_ host: Snapshot, _ client: Snapshot, mismatch: Bool) throws {
  var results = [Result<Snapshot, Error>]()
  var writes = [Snapshot]()
  let key = Cipher.secret()
  let mac = Exchange(host, key: key, commit: { writes.append($0) }, finish: { results.append($0) })
  let phone = Exchange(
    client, key: mismatch ? Cipher.secret() : key,
    commit: { writes.append($0) }, finish: { results.append($0) })
  let params = NWParameters.tcp
  params.requiredInterfaceType = .loopback
  params.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: .any)
  let listener = try NWListener(using: params)
  defer {
    listener.cancel()
    mac.stop()
    phone.stop()
  }
  listener.newConnectionHandler = { mac.connect($0, host: true) }
  listener.stateUpdateHandler = { [weak listener] status in
    if case .ready = status, let port = listener?.port {
      phone.connect(NWConnection(host: "127.0.0.1", port: port, using: .tcp), host: false)
    }
  }
  listener.start(queue: .main)
  let end = Date().addingTimeInterval(8)
  while results.count < 2 && Date() < end {
    RunLoop.main.run(until: Date().addingTimeInterval(0.02))
  }
  try check(results.count == 2, "Обмен по TCP не завершён")
  if mismatch {
    try check(writes.isEmpty && results.allSatisfy { (try? $0.get()) == nil }, "Чужой ключ")
  } else {
    for response in results { _ = try response.get() }
    try check(
      writes.count == 2 && writes[0].document == host.document
        && writes[1].document == host.document, "Передача по TCP")
  }
}

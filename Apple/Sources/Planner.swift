import CryptoKit
import Foundation
import ImageIO
import SQLite3

enum Failure: String, LocalizedError {
  case invalid = "Неверная структура копии или неподдерживаемая версия"
  case database = "Не удалось открыть или обновить базу"
  case locked = "Ключ профиля недоступен"
  case conflict = "Оба устройства изменены. Сохраните копии и выберите версию для обоих устройств."
  case offline = "Нет связи. Изменения сохранены локально."
  var errorDescription: String? { rawValue }
}

typealias Object = [String: Any]
struct Planner {
  static let empty = Data(
    #"{"days":{},"later":[],"goals":[],"habits":[],"med":[],"night":[],"water":2000,"sleep":8,"kcal":0,"name":""}"#
      .utf8)
  let json: Data
  let report: String
  static func validDate(_ s: String) -> Bool {
    guard s.utf8.count == 10 else { return false }
    let parts = s.split(separator: "-", omittingEmptySubsequences: false)
    guard parts.map({ $0.count }) == [4, 2, 2], let year = Int(parts[0]), let month = Int(parts[1]),
      let day = Int(parts[2]), year > 0, (1...12).contains(month), day > 0
    else { return false }
    let leap = year % 400 == 0 || (year % 4 == 0 && year % 100 != 0)
    return day <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]
  }
  init(_ input: Data) throws {
    guard input.count <= 16_000_000,
      let root = try JSONSerialization.jsonObject(with: input) as? Object,
      let days = root["days"] as? [String: Object], root["version"] == nil
    else { throw Failure.invalid }
    func number(_ x: Any?) throws -> Double {
      guard let n = x as? NSNumber, CFGetTypeID(n) != CFBooleanGetTypeID(), n.doubleValue.isFinite,
        n.doubleValue >= 0
      else { throw Failure.invalid }
      return n.doubleValue
    }
    func limits(_ obj: Object) throws {
      guard try number(obj["water"]) > 0, try number(obj["sleep"]) > 0,
        try number(obj["sleep"]) <= 24
      else { throw Failure.invalid }
      _ = try number(obj["kcal"] ?? 0)
    }
    func clock(_ val: Any?) throws {
      guard let s = val as? String,
        s.range(of: #"^([01][0-9]|2[0-3]):[0-5][0-9]$"#, options: .regularExpression) != nil
      else { throw Failure.invalid }
    }
    func validID(_ value: Any) -> Bool {
      if let s = value as? String {
        return !s.isEmpty && !["__proto__", "constructor", "prototype"].contains(s)
      }
      return (try? number(value)) != nil
    }
    func rows(_ obj: Object, _ kind: String) throws -> [Object] {
      guard let array = obj[kind] as? [Object] else { throw Failure.invalid }
      var ids = Set<String>()
      for row in array {
        guard let name = row["name"] as? String,
          !name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        else { throw Failure.invalid }
        if let id = row["id"] {
          guard validID(id), ids.insert(String(describing: id)).inserted else {
            throw Failure.invalid
          }
        } else if ["habits", "night", "med", "topics"].contains(kind) {
          throw Failure.invalid
        }
        if kind == "topics", !(row["id"] is String) { throw Failure.invalid }
        if let topic = row["topic"], !(topic is String) { throw Failure.invalid }
        if let done = row["done"], !(done is Bool) { throw Failure.invalid }
        for k in ["until", "completed"] {
          if let v = row[k], !(v is NSNull) {
            guard let text = v as? String, text.isEmpty || Self.validDate(text) else {
              throw Failure.invalid
            }
          }
        }
        if let t = row["time"], (t as? String) != "" { try clock(t) }
        for k in ["kcal", "sets", "reps", "weight"] where row[k] != nil && (row[k] as? String) != ""
        { _ = try number(row[k]) }
      }
      return array
    }
    try limits(root)
    for k in ["name", "city", "bio", "birthday"] where root[k] != nil && !(root[k] is String) {
      throw Failure.invalid
    }
    for k in ["habits", "med", "night", "later", "goals"] { _ = try rows(root, k) }
    if let photo = root["avatar"] {
      let prefix = "data:image/jpeg;base64,"
      guard let url = photo as? String, url.hasPrefix(prefix),
        let bytes = Data(base64Encoded: String(url.dropFirst(prefix.count))),
        let src = CGImageSourceCreateWithData(bytes as CFData, nil),
        CGImageSourceGetType(src) as String? == "public.jpeg", CGImageSourceGetCount(src) == 1,
        CGImageSourceGetStatus(src) == .statusComplete
      else { throw Failure.invalid }
    }
    var tasks = 0
    for (date, d) in days {
      guard Self.validDate(date), let marks = d["marks"] as? Object,
        marks.values.allSatisfy({ $0 is Bool })
      else { throw Failure.invalid }
      _ = try number(d["water"])
      tasks += try rows(d, "plan").count
      for k in ["food", "sport"] { _ = try rows(d, k) }
      if d["topics"] != nil { _ = try rows(d, "topics") }
      if let mood = d["mood"], !(mood is NSNull) {
        let value = try number(mood)
        guard value.rounded() == value, value <= 4 else { throw Failure.invalid }
      }
      if d["bed"] != nil || d["wake"] != nil {
        try clock(d["bed"])
        try clock(d["wake"])
      }
      if let duration = d["duration"], try number(duration) > 1440 { throw Failure.invalid }
      if let l = d["limits"] {
        guard let obj = l as? Object else { throw Failure.invalid }
        try limits(obj)
      }
      if let ids = d["habitIds"] {
        guard let values = ids as? [Any], values.allSatisfy(validID) else { throw Failure.invalid }
      }
      if let note = d["note"], !(note is String) { throw Failure.invalid }
    }
    report =
      "Дней — \(days.count), дел — \(tasks). Фото "
      + (root["avatar"] == nil ? "отсутствует" : "есть")
    json = try JSONSerialization.data(
      withJSONObject: root, options: [.sortedKeys, .withoutEscapingSlashes])
    guard json.count <= 16_000_000 else { throw Failure.invalid }
  }
}

enum Cipher {
  static func secret() -> Data { SymmetricKey(size: .bits256).withUnsafeBytes { Data($0) } }
  static func seal(_ data: Data, _ key: Data, _ purpose: String) throws -> Data {
    try AES.GCM.seal(data, using: SymmetricKey(data: key), authenticating: Data(purpose.utf8))
      .combined!
  }
  static func open(_ data: Data, _ key: Data, _ purpose: String) throws -> Data {
    try AES.GCM.open(
      AES.GCM.SealedBox(combined: data), using: SymmetricKey(data: key),
      authenticating: Data(purpose.utf8))
  }
}

// A single encrypted row is both the current profile and its durable pending snapshot.
struct Snapshot: Codable {
  var document = Planner.empty
  var revision = UUID()
  var modified = Date()
  var agreed: UUID?
  var common: Data?
  var lastSync: Date?
  var pairing: Data?
  var deleted: [String: Date] = [:]
  var pending: Bool { revision != agreed }
  mutating func replace(_ next: Planner) throws {
    let old = try Planner(document)
    if old.json == next.json { return }
    func ids(_ data: Data) throws -> Set<String> {
      let root = try JSONSerialization.jsonObject(with: data) as! Object
      var result = Set<String>()
      func collect(_ obj: Object, _ keys: [String], _ prefix: String) {
        for k in keys {
          for item in obj[k] as? [Object] ?? [] {
            if let id = item["id"] { result.insert("\(prefix)/\(k)/\(id)") }
          }
        }
      }
      collect(root, ["habits", "med", "night", "goals", "later"], "")
      for (day, obj) in root["days"] as! [String: Object] {
        result.insert(day)
        collect(obj, ["plan", "topics", "sport", "food"], day)
        for key in (obj["marks"] as? Object ?? [:]).keys { result.insert(day + "/marks/" + key) }
      }
      return result
    }
    let current = try ids(next.json)
    modified = Date()
    for id in try ids(document).subtracting(current) { deleted[id] = modified }
    for id in current { deleted[id] = nil }
    document = next.json
    revision = UUID()
  }
}

final class Store {
  private var db: OpaquePointer?
  init(_ path: String) throws {
    guard sqlite3_open(path, &db) == SQLITE_OK else { throw Failure.database }
    let version = try statement("PRAGMA user_version")
    defer { sqlite3_finalize(version) }
    guard sqlite3_step(version) == SQLITE_ROW, sqlite3_column_int(version, 0) <= 1 else {
      throw Failure.database
    }
    sqlite3_reset(version)
    guard
      sqlite3_exec(
        db,
        "BEGIN; CREATE TABLE IF NOT EXISTS profiles(id TEXT PRIMARY KEY, payload BLOB NOT NULL); PRAGMA user_version=1; COMMIT;",
        nil, nil, nil) == SQLITE_OK
    else { throw Failure.database }
  }
  deinit { sqlite3_close(db) }
  func statement(_ sql: String) throws -> OpaquePointer {
    var s: OpaquePointer?
    guard sqlite3_prepare_v2(db, sql, -1, &s, nil) == SQLITE_OK, let s else {
      throw Failure.database
    }
    return s
  }
  func load(_ id: UUID, _ key: Data) throws -> Snapshot? {
    let s = try statement("SELECT payload FROM profiles WHERE id=?")
    defer { sqlite3_finalize(s) }
    sqlite3_bind_text(s, 1, id.uuidString, -1, unsafeBitCast(-1, to: sqlite3_destructor_type.self))
    let code = sqlite3_step(s)
    if code == SQLITE_DONE { return nil }
    guard code == SQLITE_ROW, let bytes = sqlite3_column_blob(s, 0) else { throw Failure.database }
    let raw = Data(bytes: bytes, count: Int(sqlite3_column_bytes(s, 0)))
    return try JSONDecoder().decode(Snapshot.self, from: Cipher.open(raw, key, id.uuidString))
  }
  func save(_ value: Snapshot, _ id: UUID, _ key: Data) throws {
    let raw = try Cipher.seal(JSONEncoder().encode(value), key, id.uuidString)
    let s = try statement("INSERT OR REPLACE INTO profiles VALUES (?,?)")
    defer { sqlite3_finalize(s) }
    let copy = unsafeBitCast(-1, to: sqlite3_destructor_type.self)
    guard sqlite3_bind_text(s, 1, id.uuidString, -1, copy) == SQLITE_OK,
      raw.withUnsafeBytes({ sqlite3_bind_blob(s, 2, $0.baseAddress, Int32($0.count), copy) })
        == SQLITE_OK, sqlite3_step(s) == SQLITE_DONE
    else { throw Failure.database }
  }
}

// Native day editor preserves fields owned by the other planner sections.
struct DayPlan {
  private var root: Object
  private var record: Object
  let day: String
  private(set) var tasks: [Object]
  private(set) var topics: [Object]
  init(document: Data, day: String) throws {
    guard Planner.validDate(day),
      let root = try JSONSerialization.jsonObject(with: document) as? Object,
      let days = root["days"] as? [String: Object]
    else { throw Failure.invalid }
    self.root = root
    self.day = day
    record =
      days[day] ?? [
        "food": [], "sport": [], "water": 0, "marks": Object(), "note": "",
        "limits": ["water": root["water"]!, "sleep": root["sleep"]!, "kcal": root["kcal"] ?? 0],
      ]
    topics = record["topics"] as? [Object] ?? []
    tasks = record["plan"] as? [Object] ?? []
  }
  mutating func addTopic(_ name: String) -> String {
    let id = UUID().uuidString
    topics.append(["id": id, "name": name])
    return id
  }
  mutating func addTask(_ name: String, topic: String) {
    tasks.append(["id": UUID().uuidString, "name": name, "topic": topic, "time": "", "done": false])
  }
  func done(_ index: Int) -> Bool { (tasks[index]["done"] as? NSNumber)?.boolValue ?? false }
  mutating func toggle(_ index: Int) { tasks[index]["done"] = !done(index) }
  func document() throws -> Data {
    var row = record
    var output = root
    row["topics"] = topics
    row["plan"] = tasks
    var days = root["days"] as! [String: Object]
    days[day] = row
    output["days"] = days
    return try JSONSerialization.data(withJSONObject: output)
  }
}

import AppKit
import Foundation

func check(_ condition: @autoclosure () throws -> Bool, _ label: String) throws {
  if try !condition() { fatalError(label) }
}
func rejects(_ block: () throws -> Void) {
  do {
    try block()
    fatalError("Ожидалась ошибка")
  } catch {}
}

@main struct Run {
  static func main() throws {
    let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    defer { try? FileManager.default.removeItem(at: dir) }
    let nativePath = dir.appendingPathComponent("native.db").path
    let user = UUID()
    let key = Cipher.secret()
    var plan = try DayPlan(document: Planner.empty, day: "2026-11-03")
    let group = plan.addTopic("Дом")
    plan.addTask("Цветы", topic: group)
    plan.toggle(0)
    var snapshot = Snapshot()
    try snapshot.replace(Planner(plan.document()))
    try Store(nativePath).save(snapshot, user, key)
    let saved = try Store(nativePath).load(user, key)!
    let after = try DayPlan(document: saved.document, day: "2026-11-03")
    try check(
      after.done(0) && after.tasks.first?["topic"] as? String == group
        && after.tasks.first?["time"] as? String == "", "План дня")
    try check(DayPlan(document: saved.document, day: "2026-11-04").tasks.isEmpty, "Другой день")
    try check(Store(nativePath).load(UUID(), key) == nil, "Другой пользователь")
    let path = dir.appendingPathComponent("test.db").path
    let a = UUID()
    let b = UUID()
    let ka = Cipher.secret()
    let kb = Cipher.secret()
    let day = "2026-12-18"
    let task: Object = [
      "name": "Прочитать", "topic": "book", "done": true, "time": "", "id": "task-1",
    ]
    let entry: Object = [
      "topics": [["name": "Книги", "id": "book"]], "plan": [task], "food": [], "sport": [],
      "marks": ["0.25": true], "mood": 4, "water": 2000, "bed": "23:15", "wake": "07:00",
    ]
    var root = try JSONSerialization.jsonObject(with: Planner.empty) as! Object
    root["days"] = [day: entry]
    root["habits"] = [["name": "Чтение", "id": 0.25] as Object]
    let photo = NSBitmapImageRep(
      bitmapDataPlanes: nil, pixelsWide: 2, pixelsHigh: 2, bitsPerSample: 8, samplesPerPixel: 3,
      hasAlpha: false, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    root["avatar"] =
      "data:image/jpeg;base64,"
      + photo.representation(using: .jpeg, properties: [:])!.base64EncodedString()
    let one = try Planner(JSONSerialization.data(withJSONObject: root))
    root["days"] = Object()
    root["name"] = "Другой"
    let two = try Planner(JSONSerialization.data(withJSONObject: root))
    var mac = Snapshot()
    var phone = Snapshot()
    do {
      let db = try Store(path)
      try mac.replace(one)
      try db.save(mac, a, ka)
      let first = mac.revision
      try mac.replace(one)
      try check(mac.revision == first, "Дубликат")
      var other = Snapshot()
      try other.replace(two)
      try db.save(other, b, kb)
      rejects { _ = try db.load(a, kb) }
      for bad in [
        Data("{}".utf8), Data(one.json.dropLast()),
        Data(
          String(decoding: one.json, as: UTF8.self).replacingOccurrences(
            of: "\"mood\":4", with: "\"mood\":5"
          ).utf8),
      ] {
        rejects {
          try mac.replace(Planner(bad))
          try db.save(mac, a, ka)
        }
      }
    }
    let reopened = try Store(path)
    try check(reopened.load(a, ka)?.document == one.json, "Перезапуск")
    try check(reopened.load(b, kb)?.document == two.json, "Изоляция")
    let sealed = try Cipher.seal(one.json, ka, "ritm-backup-1")
    rejects { _ = try Cipher.open(sealed, kb, "ritm-backup-1") }
    rejects { _ = try Cipher.open(sealed.dropLast(), ka, "ritm-backup-1") }
    let clean = try Store(":memory:")
    var restored = Snapshot()
    try restored.replace(Planner(Cipher.open(sealed, ka, "ritm-backup-1")))
    try clean.save(restored, b, kb)
    try check(clean.load(b, kb)?.document == one.json, "Восстановление")
    if ProcessInfo.processInfo.environment["RITM_LOOPBACK"] == "1" {
      try loopback(mac, phone, mismatch: true)
      try loopback(mac, phone, mismatch: false)
      print("PASS · loopback")
    }
    let initial = try Packet(phone).resolve(on: mac)
    mac = try initial.apply(to: mac)
    phone = try initial.apply(to: phone)
    try phone.replace(two)
    let change = try Packet(phone).resolve(on: mac)
    mac = try change.apply(to: mac)
    let retry = try Packet(phone).resolve(on: mac)
    phone = try retry.apply(to: phone)
    try check(
      phone.document == mac.document && !phone.pending && mac.deleted[day + "/plan/task-1"] != nil,
      "Удаление и повтор")
    try mac.replace(one)
    root["city"] = "Москва"
    try phone.replace(Planner(JSONSerialization.data(withJSONObject: root)))
    let joint = try Packet(phone).resolve(on: mac)
    let data = try JSONSerialization.jsonObject(with: joint.document) as! Object
    try check(
      data["city"] as? String == "Москва" && (data["days"] as? Object)?[day] != nil, "Слияние")
    root["name"] = "Два"
    try phone.replace(Planner(JSONSerialization.data(withJSONObject: root)))
    rejects { _ = try Packet(phone).resolve(on: mac) }
    if let output = CommandLine.arguments.dropFirst().first {
      let source = try String(contentsOfFile: "../ritm/dist/app.js", encoding: .utf8)
      try Page.script(source, document: one.json, dark: false, profile: "Профиль 1").write(
        toFile: output, atomically: true, encoding: .utf8)
    }
    print("PASS · Swift / SQLite / backup / sync")
  }
}

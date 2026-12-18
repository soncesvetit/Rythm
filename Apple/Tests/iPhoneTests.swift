import SwiftUI
import WebKit
import XCTest

@testable import Ritm

final class iPhoneTests: XCTestCase {
  func testProfilesAndDayAfterReopening() throws {
    let directory = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
    defer { try? FileManager.default.removeItem(at: directory) }
    let path = directory.appendingPathComponent("fixture.sqlite").path
    let owner = UUID()
    let other = UUID()
    let key = Cipher.secret()
    var day = try DayPlan(document: Planner.empty, day: "2026-12-18")
    let topic = day.addTopic("Дом")
    day.addTask("Полить цветы", topic: topic)
    day.toggle(0)
    var state = Snapshot()
    try state.replace(Planner(day.document()))
    try Store(path).save(state, owner, key)
    let reopened = try Store(path)
    XCTAssertNil(try reopened.load(other, key))
    XCTAssertThrowsError(try reopened.load(owner, Cipher.secret()))
    let saved = try XCTUnwrap(reopened.load(owner, key))
    let plan = try DayPlan(document: saved.document, day: "2026-12-18")
    XCTAssertTrue(plan.done(0))
    XCTAssertEqual(plan.tasks.first?["topic"] as? String, topic)
    XCTAssertEqual(plan.tasks.first?["time"] as? String, "")
    XCTAssertTrue(try DayPlan(document: saved.document, day: "2026-12-19").tasks.isEmpty)
  }

  @MainActor
  func testOfflineWebPlanner() async throws {
    let saved = expectation(description: "Изменение из WebKit")
    var json: Data?
    let dashboard = Dashboard(
      document: Planner.empty, profile: "Профиль 1",
      save: {
        json = $0
        saved.fulfill()
      }, warn: { XCTFail($0) }, confirm: { _, answer in answer(false) })
    let host = UIHostingController(rootView: dashboard)
    let scene = try XCTUnwrap(
      UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
    let window = UIWindow(windowScene: scene)
    window.rootViewController = host
    window.isHidden = false
    defer { window.isHidden = true }
    func webView(_ view: UIView) -> WKWebView? {
      if let web = view as? WKWebView { return web }
      for child in view.subviews {
        if let web = webView(child) { return web }
      }
      return nil
    }
    var ready: WKWebView?
    for _ in 0..<150 {
      if let web = webView(host.view),
        (try? await web.evaluateJavaScript("!!document.querySelector('.water .box')")) as? Bool
          == true
      {
        ready = web
        break
      }
      try await Task.sleep(nanoseconds: 100_000_000)
    }
    let web = try XCTUnwrap(ready)
    _ = try await web.evaluateJavaScript("document.querySelector('.water .box').click(); true")
    await fulfillment(of: [saved], timeout: 5)
    let doc = try Planner(XCTUnwrap(json))
    let root = try XCTUnwrap(JSONSerialization.jsonObject(with: doc.json) as? Object)
    let days = try XCTUnwrap(root["days"] as? [String: Object])
    XCTAssertEqual(days.values.first?["water"] as? Int, 250)
    let sections = try await web.evaluateJavaScript(
      """
      Array.from(document.querySelectorAll('.nav'), b=>b.textContent).join('|')
      """)
    XCTAssertEqual(sections as? String, "Главное|Мысль|Цели|Профиль")
  }
}

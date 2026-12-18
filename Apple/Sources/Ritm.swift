import LocalAuthentication
import Security
import SwiftUI
import UniformTypeIdentifiers
import UserNotifications

private typealias ViewState<T> = SwiftUI.State<T>

struct Archive: FileDocument {
  static var readableContentTypes: [UTType] { [.data] }
  var data: Data
  init(_ data: Data) { self.data = data }
  init(configuration: ReadConfiguration) throws {
    data = configuration.file.regularFileContents ?? Data()
  }
  func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
    FileWrapper(regularFileWithContents: data)
  }
}

enum Vault {
  static func key(_ id: UUID) throws -> Data {
    var query: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "local.ritm.v1",
      kSecAttrAccount as String: id.uuidString,
    ]
    var result: CFTypeRef?
    var lookup = query
    lookup[kSecReturnData as String] = true
    let code = SecItemCopyMatching(lookup as CFDictionary, &result)
    if code == errSecSuccess, let key = result as? Data { return key }
    guard code == errSecItemNotFound else { throw Failure.locked }
    let key = Cipher.secret()
    query[kSecValueData as String] = key
    query[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
    guard SecItemAdd(query as CFDictionary, nil) == errSecSuccess else { throw Failure.locked }
    return key
  }
}

@MainActor final class Session: ObservableObject {
  @Published var state: Snapshot?
  @Published var message = ""
  @Published var sync: Exchange?
  @Published var generation = UUID()
  @Published var prompt = ""
  var answer: ((Bool) -> Void)?
  var id = UUID()
  var profile = ""
  private var key = Data()
  private var store: Store?
  private var auth: LAContext?
  func unlock(_ slot: Int) async {
    let ctx = LAContext()
    auth = ctx
    do {
      guard
        try await ctx.evaluatePolicy(
          .deviceOwnerAuthentication, localizedReason: "Открыть личный планер"), auth === ctx
      else { return }
      profile = "Профиль \(slot)"
      let name = "ritm.profile.\(slot)"
      id = UserDefaults.standard.string(forKey: name).flatMap(UUID.init(uuidString:)) ?? UUID()
      UserDefaults.standard.set(id.uuidString, forKey: name)
      let base = try FileManager.default.url(
        for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true
      ).appendingPathComponent("Ritm")
      try FileManager.default.createDirectory(at: base, withIntermediateDirectories: true)
      let storage = try Store(base.appendingPathComponent("planner.sqlite").path)
      let secret = try Vault.key(id)
      let snapshot = try storage.load(id, secret) ?? Snapshot()
      _ = try Planner(snapshot.document)
      try storage.save(snapshot, id, secret)
      key = secret
      store = storage
      generation = UUID()
      state = snapshot
    } catch { message = error.localizedDescription }
  }
  func lock() {
    auth?.invalidate()
    auth = nil
    sync?.stop()
    sync = nil
    answer?(false)
    answer = nil
    prompt = ""
    generation = UUID()
    state = nil
    store = nil
    key = Data()
  }
  func update(_ next: Snapshot) throws {
    guard let store else { throw Failure.locked }
    try store.save(next, id, key)
    if sync != nil { generation = UUID() }
    state = next
  }
  func save(_ input: Data, token: UUID) {
    guard generation == token, var next = state, sync == nil else { return }
    do {
      try next.replace(Planner(input))
      if next.revision != state?.revision { try update(next) }
    } catch { message = "Запись не сохранена. " + error.localizedDescription }
  }
  func pair(_ value: Data?) {
    guard var next = state else { return }
    next.pairing = value
    next.agreed = nil
    next.common = nil
    next.lastSync = nil
    do { try update(next) } catch { message = error.localizedDescription }
  }
  func exchange() {
    guard let current = state, let secret = current.pairing else { return }
    let job = Exchange(
      current, key: secret,
      commit: { [weak self] next in
        guard let self else { throw Failure.locked }
        try self.update(next)
      }
    ) { [weak self] result in
      self?.sync = nil
      switch result {
      case .success:
        self?.message = "Обмен завершён"
      case .failure(let e): self?.message = e.localizedDescription
      }
    }
    sync = job
    do {
      #if os(macOS)
        try job.start(host: true)
      #else
        try job.start(host: false)
      #endif
    } catch {
      job.stop()
      sync = nil
      message = error.localizedDescription
    }
  }
}

struct Options: View {
  @ObservedObject var session: Session
  @Environment(\.dismiss) var dismiss
  @ViewState private var code = ""
  @ViewState private var recovery = ""
  @ViewState private var archive: Archive?
  @ViewState private var exporting = false
  @ViewState private var importing = false
  @ViewState private var preview: Planner?
  @ViewState private var error = ""
  @ViewState private var time = Date()
  var body: some View {
    NavigationStack {
      Form {
        if let state = session.state {
          Section("Копии · " + session.profile) {
            Text(
              "Храните ключ отдельно от файла. При восстановлении записи этого профиля будут заменены."
            )
            TextField("Ключ восстановления", text: $recovery).autocorrectionDisabled()
            if !recovery.isEmpty { Text(recovery).textSelection(.enabled) }
            Button("Создать копию с новым ключом") {
              do {
                let key = Cipher.secret()
                recovery = key.base64EncodedString()
                archive = Archive(try Cipher.seal(state.document, key, "ritm-backup-1"))
                exporting = true
              } catch { self.error = error.localizedDescription }
            }
            Button("Открыть копию или JSON из браузера") { importing = true }
          }
          .disabled(session.sync != nil)
          Section("Обмен дома") {
            Text(
              state.lastSync.map { "Последний обмен · " + $0.formatted() } ?? "Обмена ещё не было")
            if state.pending { Text("Есть изменения на устройстве") }
            if let key = state.pairing {
              #if os(macOS)
                DisclosureGroup("Код для iPhone") {
                  Text(key.base64EncodedString()).textSelection(.enabled)
                }
              #endif
              if session.sync == nil {
                Button("Синхронизировать") { session.exchange() }
                Button("Отозвать доступ", role: .destructive) { session.pair(nil) }
              } else {
                ProgressView("Ожидаю второе устройство")
                Button("Отменить") {
                  session.sync?.stop()
                  session.sync = nil
                }
              }
            } else {
              #if os(macOS)
                Button("Создать код сопряжения") { session.pair(Cipher.secret()) }
              #else
                SecureField("Код этого профиля с Mac", text: $code)
                Button("Связать с Mac") {
                  guard let secret = Data(base64Encoded: code), secret.count == 32 else {
                    error = "Проверьте код"
                    return
                  }
                  session.pair(secret)
                  code = ""
                }
              #endif
            }
          }
          #if os(iOS)
            Section("Напоминание только на iPhone") {
              DatePicker("Каждый день", selection: $time, displayedComponents: .hourAndMinute)
              Button("Включить или изменить") {
                Task {
                  do {
                    let center = UNUserNotificationCenter.current()
                    guard try await center.requestAuthorization(options: [.alert, .sound]) else {
                      error = "Разрешите уведомления в настройках"
                      return
                    }
                    let body = UNMutableNotificationContent()
                    body.title = "Ритм"
                    body.body = "Пора заглянуть в планер"
                    body.sound = .default
                    let trigger = UNCalendarNotificationTrigger(
                      dateMatching: Calendar.current.dateComponents([.hour, .minute], from: time),
                      repeats: true)
                    try await center.add(
                      .init(identifier: session.id.uuidString, content: body, trigger: trigger))
                  } catch { self.error = error.localizedDescription }
                }
              }
              Button("Выключить") {
                UNUserNotificationCenter.current().removePendingNotificationRequests(
                  withIdentifiers: [session.id.uuidString])
              }
            }
          #endif
        }
      }.formStyle(.grouped).navigationTitle("Настройки")
        .toolbar { Button("Готово") { dismiss() }.disabled(session.sync != nil) }
    }.interactiveDismissDisabled(session.sync != nil)
      .fileExporter(
        isPresented: $exporting, document: archive, contentType: .data, defaultFilename: "Ritm.ritm"
      ) { result in if case .failure(let e) = result { error = e.localizedDescription } }
      .fileImporter(isPresented: $importing, allowedContentTypes: [.data]) { result in
        do {
          let url = try result.get()
          let access = url.startAccessingSecurityScopedResource()
          defer { if access { url.stopAccessingSecurityScopedResource() } }
          guard (try url.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0) < 17_000_000 else {
            throw Failure.invalid
          }
          let bytes = try Data(contentsOf: url)
          if let plain = try? Planner(bytes) {
            preview = plain
          } else {
            guard let key = Data(base64Encoded: recovery), key.count == 32 else {
              throw Failure.invalid
            }
            preview = try Planner(Cipher.open(bytes, key, "ritm-backup-1"))
          }
        } catch { self.error = error.localizedDescription }
      }
      .alert(
        "Заменить записи · " + session.profile,
        isPresented: Binding(get: { preview != nil }, set: { if !$0 { preview = nil } }),
        presenting: preview
      ) { p in
        Button("Заменить", role: .destructive) {
          session.save(p.json, token: session.generation)
          session.generation = UUID()
          dismiss()
        }
        Button("Отмена", role: .cancel) {}
      } message: {
        Text($0.report)
      }
      .alert(error, isPresented: Binding(get: { !error.isEmpty }, set: { _ in error = "" })) {
        Button("Закрыть") {}
      }
      .onChange(of: session.message) { _, value in if !value.isEmpty { dismiss() } }
      #if os(macOS)
        .frame(width: 520, height: 580)
      #endif
  }
}

struct Root: View {
  @StateObject private var session = Session()
  @Environment(\.scenePhase) var phase
  @ViewState private var options = false
  @ViewState private var full = false
  var body: some View {
    VStack {
      if let state = session.state {
        let token = session.generation
        HStack {
          Button("Закрыть", systemImage: "lock") {
            full = false
            session.lock()
          }.labelStyle(.iconOnly)
          Spacer()
          Text(session.profile)
          Spacer()
          Button(full ? "План дня" : "Все разделы") {
            full.toggle()
            session.generation = UUID()
          }
          Button("Настройки", systemImage: "gearshape") { options = true }.labelStyle(.iconOnly)
        }.padding(.horizontal)
        if full {
          Dashboard(
            document: state.document, profile: session.profile,
            save: { session.save($0, token: token) }, warn: { session.message = $0 },
            confirm: {
              session.prompt = $0
              session.answer = $1
            }
          ).id(token)
        } else {
          QuickPlan(session: session).id(token)
        }
      } else {
        VStack(spacing: 24) {
          Image(systemName: "circle.hexagongrid.fill").font(.system(size: 52)).foregroundStyle(
            .teal)
          Text("Ритм").font(.largeTitle.bold())
          ForEach(1...2, id: \.self) { slot in
            Button("Профиль \(slot)") { Task { await session.unlock(slot) } }.buttonStyle(
              .borderedProminent
            ).controlSize(.large)
          }
        }.frame(maxWidth: .infinity, maxHeight: .infinity)
      }
    }.tint(.teal)
      .sheet(isPresented: $options) { Options(session: session) }
      .alert(
        session.message,
        isPresented: Binding(get: { !session.message.isEmpty }, set: { _ in session.message = "" })
      ) { Button("Закрыть") {} }
      .alert(
        session.prompt,
        isPresented: Binding(get: { !session.prompt.isEmpty }, set: { _ in session.prompt = "" })
      ) {
        Button("Да") {
          session.answer?(true)
          session.answer = nil
        }
        Button("Отмена", role: .cancel) {
          session.answer?(false)
          session.answer = nil
        }
      }
      .onChange(of: phase) { _, p in
        if p == .background {
          options = false
          full = false
          session.lock()
        }
      }
  }
}
@main struct Ritm: App {
  var body: some Scene {
    #if os(macOS)
      Window("Ритм", id: "main") { Root().frame(minWidth: 400, minHeight: 550) }
    #else
      WindowGroup { Root() }
    #endif
  }
}

struct QuickPlan: View {
  @ObservedObject var session: Session
  @ViewState private var date = Date()
  @ViewState private var topic = ""
  @ViewState private var task = ""
  @ViewState private var selected = ""
  private var day: String {
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_US_POSIX")
    f.dateFormat = "yyyy-MM-dd"
    return f.string(from: date)
  }
  func write(_ plan: DayPlan) {
    do { try session.save(plan.document(), token: session.generation) } catch {
      session.message = error.localizedDescription
    }
  }
  var body: some View {
    NavigationStack {
      Form {
        DatePicker("Дата", selection: $date, displayedComponents: .date).onChange(of: date) {
          _, _ in selected = ""
        }
        if let doc = session.state?.document, let plan = try? DayPlan(document: doc, day: day) {
          Section("Тема") {
            TextField("Новая тема", text: $topic)
            Button("Добавить тему") {
              var edited = plan
              selected = edited.addTopic(topic)
              write(edited)
              topic = ""
            }.disabled(topic.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
          }
          Section("Дело без времени") {
            Picker("Тема", selection: $selected) {
              Text("Без темы").tag("")
              ForEach(plan.topics.indices, id: \.self) { i in
                Text(plan.topics[i]["name"] as? String ?? "").tag(
                  plan.topics[i]["id"] as? String ?? "")
              }
            }
            TextField("Название", text: $task)
            Button("Добавить дело") {
              var edited = plan
              edited.addTask(task, topic: selected)
              write(edited)
              task = ""
            }.disabled(task.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
          }
          Section("План дня") {
            ForEach(plan.tasks.indices, id: \.self) { i in
              let item = plan.tasks[i]
              Button {
                var edited = plan
                edited.toggle(i)
                write(edited)
              } label: {
                HStack {
                  Image(systemName: plan.done(i) ? "checkmark.circle.fill" : "circle")
                  VStack(alignment: .leading) {
                    Text(item["name"] as? String ?? "").strikethrough(plan.done(i))
                    if let group = plan.topics.first(where: {
                      ($0["id"] as? String) == (item["topic"] as? String)
                    }) {
                      Text(group["name"] as? String ?? "").font(.caption)
                    }
                  }
                }
              }.accessibilityValue(plan.done(i) ? "Выполнено" : "Открыто")
            }
          }
        }
      }.formStyle(.grouped).navigationTitle("План дня")
    }.environment(\.locale, Locale(identifier: "ru_RU"))

  }
}

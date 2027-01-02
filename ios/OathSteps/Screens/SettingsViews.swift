import OathStepsCore
import SwiftUI
import UniformTypeIdentifiers

struct SettingsView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State private var sheet: SheetKind?
    @State private var confirmReset = false
    @State private var notificationsDenied = false

    enum SheetKind: String, Identifiable {
        case filing, interview, delete
        var id: String { rawValue }
    }

    var body: some View {
        let p = model.data.profile
        let route = routeFor(p)
        let iv = model.data.journey.interview
        NavigationStack {
            Page {
                DemoBadge()
                readingCard(p)
                remindersCard(p)
                VStack(alignment: .leading, spacing: 12) {
                    SectionHeader(title: model.tr("Your study path"))
                    row(label: model.tr("Civics test"), value: model.tr(route.short), sub: p.filingDate.map { model.tr("Filed {date}", ["date": model.studyDate($0)]) } ?? model.tr("No filing date"), id: "settings-path") { sheet = .filing }
                    Divider()
                    row(label: model.tr("Interview date (optional)"), value: iv.date.isEmpty ? model.tr("Not added") : "\(model.studyDate(iv.date)) · \(model.tr(statusLabel(.interview, iv.status)))", sub: nil, id: "settings-interview") { sheet = .interview }
                    Divider()
                    Picker(model.tr("State or territory"), selection: profileBinding(\.state)) {
                        Text(model.tr("Choose one (optional)")).tag(String?.none)
                        ForEach(US_STATES) { Text($0.name).tag(Optional($0.code)) }
                    }
                    .tint(OS.tealStrong)
                }
                .card()
                accountCard
                dataCard
                demoCard
                contentCard
            }
            .navigationTitle(model.tr("Settings"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button(model.tr("Done")) { dismiss() }.accessibilityIdentifier("close-settings") } }
            .navigationDestination(for: String.self) { _ in AccountView() }
        }
        .tint(OS.teal)
        .sheet(item: $sheet) { k in
            switch k {
            case .filing: FilingSheet()
            case .interview: MilestoneSheet(key: .interview, initialStatus: iv.status == "none" ? "scheduled" : nil)
            case .delete: DeleteAllSheet()
            }
        }
        .task { await refreshPermission() }
    }

    // MARK: Cards

    private func readingCard(_ p: StudyProfile) -> some View {
        VStack(alignment: .leading, spacing: 14) {
            SectionHeader(title: model.tr("Reading and listening"))
            StudyLanguagePicker()
            segmented(model.tr("Appearance"), selection: profileBinding(\.theme), options: [(.system, model.tr("System")), (.light, model.tr("Light")), (.dark, model.tr("Dark"))])
            segmented(model.tr("Text size"), selection: profileBinding(\.textSize), options: [(.normal, model.tr("Default")), (.large, model.tr("Large")), (.xlarge, model.tr("Larger"))])
            segmented(model.tr("Audio speed"), selection: profileBinding(\.audioRate), options: [(0.8, model.tr("Slower")), (1.0, model.tr("Normal")), (1.2, model.tr("Faster"))])
            Toggle(model.tr("Reduce motion"), isOn: profileBinding(\.reduceMotion)).foregroundStyle(OS.ink)
        }
        .card()
    }

    private func remindersCard(_ p: StudyProfile) -> some View {
        let r = p.reminders
        let minutes = model.data.device.studyReminderMinutes
        return VStack(alignment: .leading, spacing: 12) {
            SectionHeader(title: model.tr("Reminders"))
            Toggle(model.tr("Study reminders"), isOn: reminderBinding(\.study)).font(.body.weight(.semibold)).foregroundStyle(OS.ink).accessibilityIdentifier("rem-study")
            if r.study {
                VStack(alignment: .leading, spacing: 8) {
                    Toggle(model.tr("Daily practice"), isOn: reminderBinding(\.daily)).toggleStyle(CheckToggle())
                    if r.daily {
                        Toggle(model.tr("Daily notification"), isOn: Binding(get: { minutes != nil }, set: { on in setStudyTime(on ? 18 * 60 : nil) }))
                            .foregroundStyle(OS.ink)
                            .accessibilityIdentifier("rem-daily-notify")
                        if let minutes {
                            DatePicker(model.tr("Time"), selection: Binding(get: { timeDate(minutes) }, set: { setStudyTime(minuteOfDay($0)) }), displayedComponents: .hourAndMinute)
                                .foregroundStyle(OS.ink)
                        }
                    }
                    Toggle(model.tr("When reviews are due"), isOn: reminderBinding(\.review)).toggleStyle(CheckToggle())
                    HStack {
                        hourPicker(model.tr("Quiet from"), selection: reminderBinding(\.quietFrom))
                        hourPicker(model.tr("Quiet until"), selection: reminderBinding(\.quietTo))
                    }
                    if r.quietFrom == r.quietTo { ErrorText(text: model.tr("Start and end can’t be the same time.")) }
                }
                .padding(.leading, 4)
            }
            Divider()
            Toggle(isOn: reminderBinding(\.appointments)) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(model.tr("Appointment reminders")).font(.body.weight(.semibold))
                    Text(model.tr("7 days and 1 day before, and on the day")).font(.meta).foregroundStyle(OS.muted)
                }
            }
            .foregroundStyle(OS.ink)
            .accessibilityIdentifier("rem-appointments")
            if notificationsDenied && wantsNotifications {
                VStack(alignment: .leading, spacing: 6) {
                    Text(model.tr("Notifications are turned off for OathSteps in iPhone Settings, so reminders only show inside the app."))
                    if let url = URL(string: UIApplication.openNotificationSettingsURLString) {
                        Link(model.tr("Open iPhone Settings"), destination: url).font(.subheadline.weight(.semibold)).foregroundStyle(OS.tealStrong)
                    }
                }
                .foregroundStyle(OS.ink)
                .card(.amber, padding: 12)
            }
            Text(model.tr("Notifications are scheduled on this iPhone. Nothing is sent from a server, and nothing shows during quiet hours.")).font(.meta).foregroundStyle(OS.muted)
        }
        .card()
    }

    private var accountCard: some View {
        let acct = model.account
        let outbox = model.data.outboxSummary
        return VStack(alignment: .leading, spacing: 10) {
            SectionHeader(title: model.tr("Account and sync"))
            if !acct.configured {
                Text(model.tr("Accounts are not available in this version. Everything works without one, on this device.")).foregroundStyle(OS.muted)
            } else {
                Text(acct.signedIn ? signedInAs(acct.user) + " " + model.tr("Changes waiting to sync: {pending}. Failed: {failed}.", ["pending": model.number(outbox.pending), "failed": model.number(outbox.failed)]) : model.tr("Optional. Keeps your progress across devices. Guest study is complete without one."))
                    .foregroundStyle(OS.muted)
                NavigationLink(value: "account") {
                    Label(acct.signedIn ? model.tr("Manage account and sync") : model.tr("Create account or sign in"), systemImage: "person.crop.circle")
                }
                .buttonStyle(.neutral)
                .accessibilityIdentifier("open-account")
            }
        }
        .card()
    }

    private var dataCard: some View {
        VStack(alignment: .leading, spacing: 10) {
            SectionHeader(title: model.tr("Your data"))
            Text(model.tr("Stays on this iPhone unless you sign in and choose to sync. iPhone backups can include it.")).foregroundStyle(OS.muted)
            ShareLink(item: ExportFile(data: model.data), preview: SharePreview(model.tr("OathSteps study data"))) {
                Label(model.tr("Export my study data"), systemImage: "square.and.arrow.up").frame(maxWidth: .infinity, alignment: .leading)
            }
            .buttonStyle(.neutralFill)
            .accessibilityIdentifier("export-json")
            Text(model.tr("Settings, practice, journey dates and checklist, as a JSON file. No audio.")).font(.meta).foregroundStyle(OS.muted)
            Button { confirmReset = true } label: {
                Label(model.tr("Reset practice progress"), systemImage: "arrow.counterclockwise").frame(maxWidth: .infinity, alignment: .leading)
            }
            .buttonStyle(.neutralFill)
            .accessibilityIdentifier("reset-practice")
            Button { sheet = .delete } label: {
                Label(model.tr("Delete all data"), systemImage: "trash").frame(maxWidth: .infinity, alignment: .leading)
            }
            .buttonStyle(.danger)
            .accessibilityIdentifier("delete-all")
            if !model.data.reports.isEmpty {
                Text(model.tr("Saved answer reports included in the export: {count}.", ["count": model.number(model.data.reports.count)])).font(.meta).foregroundStyle(OS.muted)
            }
        }
        .card()
        .confirmationDialog(model.tr("Reset practice progress?"), isPresented: $confirmReset, titleVisibility: .visible) {
            Button(model.tr("Reset progress"), role: .destructive) {
                model.update { $0.resetPractice() }
                model.say("Practice progress reset.")
            }
            .accessibilityIdentifier("confirm-reset")
        } message: {
            Text(model.tr("Clears practice and mocks. Journey and settings stay."))
        }
    }

    private var demoCard: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(model.tr("Demo data")).font(.meta).foregroundStyle(OS.muted)
            Text(model.tr("Load a fictional returning learner to explore the app. Replaces practice progress; labeled Demo until cleared.")).foregroundStyle(OS.ink)
            HStack {
                Button(model.tr("Clear demo")) {
                    model.clearDemo()
                    dismiss()
                }
                .buttonStyle(.neutralFill)
                .disabled(!model.data.meta.illustrative)
                .accessibilityIdentifier("clear-demo")
                Button(model.tr("Returning learner")) { model.loadDemo() }.buttonStyle(.neutralFill).accessibilityIdentifier("settings-load-demo")
            }
            Text(model.tr("Fictional data.")).font(.meta).foregroundStyle(OS.muted)
        }
        .card(.neutral)
    }

    private var contentCard: some View {
        let g = model.content.guide
        return VStack(alignment: .leading, spacing: 8) {
            SectionHeader(title: model.tr("Content and review"))
            ForEach(model.content.allPacks, id: \.packId) { pk in
                Text(model.tr("{title}: pack {version}, retrieved {date}.", ["title": model.tr(pk.title), "version": pk.version, "date": model.studyDate(String(pk.source.retrievedAt.prefix(10)))]) + " " + reviewedBy(pk.review, at: pk.review.reviewedAt, otherwise: "Machine-checked, not yet expert-reviewed.", model.words))
            }
            Text(model.tr("Guide {version}.", ["version": g.version]) + " " + reviewedBy(g.review, at: g.review.humanReviewedAt, otherwise: "Draft, not expert-reviewed.", model.words))
            Text(model.tr("OathSteps is a private study tool. Not affiliated with USCIS. Not legal advice."))
            HStack(spacing: 16) {
                ExternalLink(title: model.tr("Privacy notice"), url: AppConfig.privacyURL)
                ExternalLink(title: model.tr("Terms of use"), url: AppConfig.termsURL)
            }
        }
        .font(.meta)
        .foregroundStyle(OS.muted)
        .card()
    }

    // MARK: Pieces

    private func signedInAs(_ user: AccountUser?) -> String {
        user.map { model.tr("Signed in as {email}.", ["email": $0.email]) } ?? model.tr("Signed in.")
    }

    private func row(label: String, value: String, sub: String?, id: String, change: @escaping () -> Void) -> some View {
        HStack {
            VStack(alignment: .leading, spacing: 2) {
                Text(label).font(.meta).foregroundStyle(OS.muted)
                Text(value).font(.body.weight(.semibold)).foregroundStyle(OS.ink).accessibilityIdentifier(id)
                if let sub { Text(sub).font(.meta).foregroundStyle(OS.muted) }
            }
            Spacer()
            Button(model.tr("Change"), action: change).buttonStyle(.ghost).accessibilityLabel(model.tr("Change: {label}", ["label": label]))
        }
    }

    private func segmented<V: Hashable>(_ title: String, selection: Binding<V>, options: [(V, String)]) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(model.tr(title)).font(.subheadline.weight(.semibold)).foregroundStyle(OS.ink)
            Picker(title, selection: selection) {
                ForEach(options, id: \.0) { Text(model.tr($0.1)).tag($0.0) }
            }
            .pickerStyle(.segmented)
        }
    }

    private func hourPicker(_ title: String, selection: Binding<Int>) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(model.tr(title)).font(.meta).foregroundStyle(OS.muted)
            Picker(title, selection: selection) {
                ForEach(0..<24, id: \.self) { h in Text("\(h % 12 == 0 ? 12 : h % 12):00 \(h < 12 ? "AM" : "PM")").tag(h) }
            }
            .tint(OS.tealStrong)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func profileBinding<V>(_ key: WritableKeyPath<StudyProfile, V>) -> Binding<V> {
        Binding(get: { model.data.profile[keyPath: key] }, set: { v in model.update { $0.updateProfile { $0[keyPath: key] = v } } })
    }

    private func reminderBinding<V>(_ key: WritableKeyPath<ReminderSettings, V>) -> Binding<V> {
        Binding(get: { model.data.profile.reminders[keyPath: key] }, set: { v in
            model.update { $0.updateProfile { $0.reminders[keyPath: key] = v } }
            Task { await askIfNeeded() }
        })
    }

    private var wantsNotifications: Bool {
        let r = model.data.profile.reminders
        return (r.study && r.daily && model.data.device.studyReminderMinutes != nil) || r.appointments
    }

    private func setStudyTime(_ minutes: Int?) {
        model.update { $0.device.studyReminderMinutes = minutes }
        Task { await askIfNeeded() }
    }

    /// Asks for permission the first time a reminder that needs a notification is on.
    private func askIfNeeded() async {
        guard wantsNotifications else { return }
        if !(await Notifier.authorized()) { _ = await Notifier.requestPermission() }
        await refreshPermission()
        model.rescheduleNotifications(force: true)
    }

    private func refreshPermission() async {
        notificationsDenied = await Notifier.denied()
    }

    private func timeDate(_ minutes: Int) -> Date {
        Calendar.current.date(bySettingHour: minutes / 60, minute: minutes % 60, second: 0, of: Date()) ?? Date()
    }

    private func minuteOfDay(_ d: Date) -> Int {
        let c = Calendar.current.dateComponents([.hour, .minute], from: d)
        return (c.hour ?? 0) * 60 + (c.minute ?? 0)
    }
}

/// Typed confirmation before everything on the device is deleted.
private struct DeleteAllSheet: View {
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State private var text = ""
    @State private var error = false
    @State private var busy = false

    var body: some View {
        EditSheet(title: "Delete all data?", saveLabel: "Delete", saveId: "confirm-delete", onSave: delete) {
            Text(model.tr("Deletes everything on this iPhone. Can’t be undone.") + (model.account.signedIn ? " " + model.tr("You will be signed out. Your account keeps what was synced; delete it from Account first if you want that gone too.") : ""))
                .foregroundStyle(OS.ink)
            VStack(alignment: .leading, spacing: 6) {
                Text(model.tr("Type DELETE to confirm")).font(.subheadline.weight(.semibold)).foregroundStyle(OS.ink)
                TextField("DELETE", text: $text)
                    .textInputAutocapitalization(.characters)
                    .autocorrectionDisabled()
                    .padding(12)
                    .background(OS.surface, in: RoundedRectangle(cornerRadius: 8))
                    .overlay(RoundedRectangle(cornerRadius: 8).strokeBorder(error ? OS.amber : OS.control, lineWidth: 1.5))
                    .onChange(of: text) { error = false }
                    .accessibilityIdentifier("delete-confirm-text")
                if error { ErrorText(text: "Type DELETE in capital letters to continue.") }
            }
        }
        .disabled(busy)
    }

    private func delete() {
        guard text == "DELETE" else { error = true; return }
        busy = true
        Task {
            if model.account.signedIn { await model.account.signOut() }
            model.deleteAllOnDevice()
            model.showSettings = false
        }
    }
}

/// The study data export, built when the share sheet asks for it.
nonisolated struct ExportFile: Transferable {
    let data: AppData
    static var transferRepresentation: some TransferRepresentation {
        DataRepresentation(exportedContentType: .json) { try $0.data.exportJSON() }
            .suggestedFileName("oathsteps-export.json")
    }
}

/// Optional account: sign in or create one, consented migration, sync, sign out and deletion.
struct AccountView: View {
    @Environment(AppModel.self) private var model
    enum Mode: String { case signUp, signIn, forgot }
    @State private var mode = Mode.signUp
    @State private var email = ""
    @State private var password = ""
    @State private var name = ""
    @State private var message: (ok: Bool, text: String)?
    @State private var busy = false
    @State private var confirmDelete = false

    var body: some View {
        let acct = model.account
        Page {
            VStack(alignment: .leading, spacing: 6) {
                Text(model.tr("Account")).font(.h1).foregroundStyle(OS.ink).accessibilityAddTraits(.isHeader)
                Text(model.tr("Optional. Accounts exist only to keep your progress across devices. Guest study is complete without one.")).foregroundStyle(OS.muted)
            }
            if let message {
                Text(model.words.saved(message.text)).foregroundStyle(OS.ink).card(message.ok ? .ok : .amber).accessibilityIdentifier("account-msg")
            }
            if !acct.signedIn { signInForm } else { signedIn(acct) }
        }
        .disabled(busy)
        .navigationTitle(model.tr("Account"))
        .navigationBarTitleDisplayMode(.inline)
    }

    private var signInForm: some View {
        VStack(alignment: .leading, spacing: 14) {
            if mode == .forgot {
                Text(model.tr("Reset your password")).font(.h2).foregroundStyle(OS.ink)
                Text(model.tr("Enter your account email. We will send a link to choose a new password.")).foregroundStyle(OS.muted)
            } else {
                Picker(model.tr("Sign in or create account"), selection: $mode) {
                    Text(model.tr("Create account")).tag(Mode.signUp)
                    Text(model.tr("Sign in")).tag(Mode.signIn)
                }
                .pickerStyle(.segmented)
            }
            if mode == .signUp {
                field("Name (what should we call you?)") { TextField("", text: $name).textContentType(.name).accessibilityIdentifier("acct-name") }
            }
            field("Email") {
                TextField("", text: $email).textContentType(.emailAddress).keyboardType(.emailAddress).textInputAutocapitalization(.never).autocorrectionDisabled().accessibilityIdentifier("acct-email")
            }
            if mode != .forgot {
                field("Password") {
                    SecureField("", text: $password).textContentType(mode == .signUp ? .newPassword : .password).accessibilityIdentifier("acct-password")
                }
                Text(model.tr("At least 10 characters.")).font(.meta).foregroundStyle(OS.muted)
            }
            Button(model.tr(mode == .signUp ? "Create account" : mode == .forgot ? "Send reset link" : "Sign in")) { Task { await submit() } }
                .buttonStyle(.primary)
                .disabled(email.isEmpty || (mode != .forgot && password.count < 10))
                .accessibilityIdentifier(mode == .forgot ? "forgot-submit" : "account-submit")
            if mode == .signIn {
                Button(model.tr("Forgot your password?")) { mode = .forgot; message = nil }.buttonStyle(.ghost)
            }
            if mode == .forgot {
                Button(model.tr("Back to sign in")) { mode = .signIn; message = nil }.buttonStyle(.ghost)
            }
            if mode == .signUp {
                Text(model.tr("By creating an account you accept the Terms and the Privacy notice.")).font(.meta).foregroundStyle(OS.muted)
            }
            Text(model.tr("We store your email, name, a password hash, your sign-in sessions and the study records you choose to sync.")).font(.meta).foregroundStyle(OS.muted)
            HStack(spacing: 16) {
                ExternalLink(title: "Terms", url: AppConfig.termsURL)
                ExternalLink(title: model.tr("Privacy notice"), url: AppConfig.privacyURL)
            }
        }
        .card()
    }

    private func signedIn(_ acct: AccountService) -> some View {
        let consent = model.data.meta.consents["migrate-guest-progress"]
        let outbox = model.data.outboxSummary
        return Group {
            VStack(alignment: .leading, spacing: 12) {
                Text(acct.user.map { model.tr($0.emailVerified ? "Signed in as {email}." : "Signed in as {email} (email not yet confirmed).", ["email": $0.email]) } ?? model.tr("Signed in.")).foregroundStyle(OS.ink)
                if consent == nil {
                    VStack(alignment: .leading, spacing: 8) {
                        Text(model.tr("Move your guest progress into this account?")).font(.body.weight(.semibold))
                        Text(model.tr(model.data.attempts.count == 1 ? "{count} practice record and your settings are stored on this iPhone. With your consent they are uploaded to your account and kept in sync. You can delete them at any time." : "{count} practice records and your settings are stored on this iPhone. With your consent they are uploaded to your account and kept in sync. You can delete them at any time.", ["count": model.number(model.data.attempts.count)]))
                        Button(model.tr("Yes, migrate and sync")) { Task { await migrate() } }.buttonStyle(.primarySmall).accessibilityIdentifier("migrate")
                    }
                    .foregroundStyle(OS.ink)
                    .card(.guide)
                } else {
                    Text(model.tr("Sync consent given {date}. {pending} pending, {failed} failed.", ["date": model.localDay(consent), "pending": model.number(outbox.pending), "failed": model.number(outbox.failed)]) + (model.data.meta.sync.lastPushAt.flatMap(parseInstant).map { " " + model.tr("Last sent {time}.", ["time": $0.formatted(Date.FormatStyle(date: .abbreviated, time: .shortened, locale: model.data.profile.studyLanguage == .bn ? Locale(identifier: "bn_BD@numbers=beng") : .current))]) } ?? ""))
                        .font(.meta).foregroundStyle(OS.muted)
                    if let e = model.data.meta.sync.lastError { ErrorText(text: model.tr("Last error: {error}", ["error": model.words.saved(e)])) }
                    Button(model.tr("Sync now")) { Task { busy = true; let r = await model.syncNow(); busy = false; message = r } }
                        .buttonStyle(.secondary)
                        .accessibilityIdentifier("sync-now")
                }
            }
            .card()
            VStack(alignment: .leading, spacing: 10) {
                SectionHeader(title: "Sign out")
                Text(model.tr("Signing out clears this iPhone’s copy of your data so the next person cannot see it. Your account keeps everything that was synced.")).foregroundStyle(OS.muted)
                Button(model.tr("Sign out")) { Task { await signOut() } }.buttonStyle(.neutral).accessibilityIdentifier("sign-out")
            }
            .card()
            VStack(alignment: .leading, spacing: 10) {
                SectionHeader(title: "Delete account")
                Text(model.tr("Removes your account, sessions and every synced record, then clears this iPhone. Not reversible.")).foregroundStyle(OS.muted)
                Button { confirmDelete = true } label: { Label(model.tr("Delete my account"), systemImage: "trash") }
                    .buttonStyle(.danger)
                    .accessibilityIdentifier("delete-account")
            }
            .card()
            .confirmationDialog(model.tr("Delete your account?"), isPresented: $confirmDelete, titleVisibility: .visible) {
                Button(model.tr("Yes, delete everything"), role: .destructive) { Task { await deleteAccount() } }
            } message: {
                Text(model.tr("Your account and everything synced to it are removed, then this iPhone is cleared."))
            }
        }
    }

    private func field<F: View>(_ label: String, @ViewBuilder _ input: () -> F) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(model.tr(label)).font(.subheadline.weight(.semibold)).foregroundStyle(OS.ink)
            input()
                .padding(12)
                .background(OS.surface, in: RoundedRectangle(cornerRadius: 8))
                .overlay(RoundedRectangle(cornerRadius: 8).strokeBorder(OS.control, lineWidth: 1.5))
        }
    }

    private func submit() async {
        busy = true
        defer { busy = false }
        message = nil
        let acct = model.account
        do {
            switch mode {
            case .forgot:
                try await acct.requestPasswordReset(email: email)
                message = (true, "If an account exists for that email, a reset link is on its way. It works for one hour.")
            case .signUp:
                try await acct.signUp(email: email, password: password, name: name)
                password = ""
                message = (true, "Account created. A confirmation email was sent.")
            case .signIn:
                try await acct.signIn(email: email, password: password)
                password = ""
                message = (true, "Signed in.")
            }
        } catch {
            message = (false, error.localizedDescription)
        }
    }

    private func migrate() async {
        busy = true
        defer { busy = false }
        do {
            try await model.account.consent("migrate-guest-progress")
        } catch {
            message = (false, "Could not record consent. Try again.")
            return
        }
        model.update { $0.meta.consents["migrate-guest-progress"] = nowIso() }
        let push = await model.push()
        let pull = await model.pull()
        if let e = push.error ?? pull.error { message = (false, e); return }
        message = (true, model.tr("Sync finished. Changes sent: {sent}. Records merged from your account: {merged}.", ["sent": model.number(push.sent), "merged": model.number(pull.merged)]))
    }

    private func signOut() async {
        busy = true
        _ = await model.push()
        await model.account.signOut()
        model.deleteAllOnDevice()
        busy = false
        model.showSettings = false
    }

    private func deleteAccount() async {
        busy = true
        do {
            try await model.account.deleteAccount()
        } catch {
            busy = false
            message = (false, model.tr("Deletion failed: {error}", ["error": model.words.saved(error.localizedDescription)]))
            return
        }
        model.deleteAllOnDevice()
        busy = false
        model.showSettings = false
    }
}

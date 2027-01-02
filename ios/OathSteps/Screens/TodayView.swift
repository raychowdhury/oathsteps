import OathStepsCore
import SwiftUI

struct TodayView: View {
    @Environment(AppModel.self) private var model
    @State private var sheet: SheetKind?

    enum SheetKind: String, Identifiable {
        case filing, interview
        var id: String { rawValue }
    }

    var body: some View {
        let s = model.snapshot
        let tasks = localizedTasks(s)
        let minutes = tasks.filter { !$0.done }.reduce(0) { $0 + $1.mins }
        let studyDone = tasks.filter { $0.key != .english }.allSatisfy(\.done)
        let planDone = tasks.allSatisfy(\.done)
        let writing = s.suggestWriting()
        let startLabel = planDone ? model.tr("Practice more") : studyDone ? (writing ? model.tr("Start writing practice") : model.tr("Start reading practice")) : model.tr("Start today’s practice")
        let start: Destination = !studyDone || planDone ? .session(.daily) : writing ? .writing : .reading

        Page {
            BanglaPreviewNotice()
            TabHeading(title: model.tr(greeting()), note: model.tr("Saved on this device"))
            if s.route.key == .none {
                VStack(alignment: .leading, spacing: 8) {
                    Label(model.tr("Your test version isn’t set"), systemImage: "flag").font(.body.weight(.semibold)).foregroundStyle(OS.amber)
                    Text(model.tr("Add your filing date to get the right test. Until then, practice uses the 2025 list.")).foregroundStyle(OS.ink)
                    Button(model.tr("Add filing date")) { sheet = .filing }.buttonStyle(.secondary)
                }
                .card(.amber)
                .accessibilityIdentifier("no-version")
            }
            if let cd = s.countdown() {
                HStack(spacing: 14) {
                    Image(systemName: "calendar").font(.title3).foregroundStyle(OS.tealStrong).frame(width: 40, height: 40).background(OS.surface, in: RoundedRectangle(cornerRadius: 10))
                    VStack(alignment: .leading, spacing: 2) {
                        Text(model.data.profile.studyLanguage == .bn && daysBetween(s.today, cd.date) > 1 ? model.tr("Interview in {count} days", ["count": model.number(daysBetween(s.today, cd.date))]) : model.tr(cd.text)).font(.h2).foregroundStyle(OS.ink)
                        Text(model.data.profile.studyLanguage == .bn ? model.tr(s.data.journey.interview.status == "rescheduled" ? "{date} · rescheduled · entered by you" : "{date} · entered by you", ["date": model.studyDate(cd.date)]) : cd.sub).font(.meta).foregroundStyle(OS.muted)
                    }
                    Spacer()
                    Button(model.tr("Edit")) { sheet = .interview }.buttonStyle(.ghost).accessibilityLabel(model.tr("Edit interview date"))
                }
                .card(.guide)
                .accessibilityElement(children: .contain)
                .accessibilityIdentifier("countdown")
            }
            if model.data.profile.studyLanguage == .bn {
                VStack(alignment: .leading, spacing: 10) {
                    Text(model.tr("Preview bilingual practice")).font(.h2).foregroundStyle(OS.ink)
                    Text(model.tr("Try translated questions from your test list. This is study practice, not an official-format mock.")).foregroundStyle(OS.muted)
                    NavigationLink(value: Destination.session(.ids(Array(s.questions.filter { BanglaCivics.entry($0, content: model.content) != nil }.prefix(5).map(\.id)), "Bangla preview"))) {
                        Text(model.tr("Start practicing"))
                    }.buttonStyle(.secondary).accessibilityIdentifier("start-bangla")
                }.card(.guide)
            }
            planCard(tasks: tasks, minutes: minutes, planDone: planDone)
            improveCard(s)
            VStack(spacing: 0) {
                NavigationLink(value: Destination.readiness) { RowLabel(icon: "chart.bar", title: model.tr("Readiness details"), subtitle: model.data.profile.studyLanguage == .bn ? (s.encountered() == 0 ? model.tr("No practice yet") : model.tr("Seen {seen} of {total} · recalled after a gap {recalled} of {total}", ["seen": model.number(s.encountered()), "total": model.number(s.questions.count), "recalled": model.number(s.delayedRecalled())])) : s.readinessTeaser()) }
                Divider()
                if let cd = s.countdown(), daysBetween(s.today, cd.date) >= 0 {
                    NavigationLink(value: Destination.guide(open: "notice")) { RowLabel(icon: "stairs", title: model.data.profile.studyLanguage == .bn ? model.tr("Next: interview on {date}", ["date": model.studyDate(cd.date)]) : "Next: interview on \(fmtDate(cd.date))", subtitle: model.tr("Read your notice")) }
                } else {
                    NavigationLink(value: Destination.journey) { RowLabel(icon: "stairs", title: model.tr("Add dates as notices arrive"), subtitle: model.tr("Journey and guide")) }
                }
            }
            .buttonStyle(.plain)
            .card(padding: 12)
        }
        .safeAreaInset(edge: .bottom) {
            ActionBar {
                NavigationLink(value: start) { Text(startLabel) }.buttonStyle(.primary).accessibilityIdentifier("start-today")
            }
        }
        .navigationTitle("OathSteps")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar { SettingsToolbar() }
        .sheet(item: $sheet) { k in
            switch k {
            case .filing: FilingSheet()
            case .interview: MilestoneSheet(key: .interview, initialStatus: model.data.journey.interview.status == "none" ? "scheduled" : nil)
            }
        }
    }

    private func localizedTasks(_ s: Snapshot) -> [PlanTask] {
        guard model.data.profile.studyLanguage == .bn else { return s.planTasks() }
        let counts = s.planCounts()
        return s.planTasks().map { task in
            var result = task
            let count = task.key == .review ? counts.due : counts.nNew
            if task.key == .english { result.title = model.tr(task.title) }
            else {
                let key = task.key == .review ? (count > 0 ? "Review {count} due questions" : "Review your due questions") : (count > 0 ? "Learn {count} new questions" : "Learn a few new questions")
                result.title = model.tr(key, ["count": model.number(count)])
            }
            result.why = model.tr(task.why)
            result.time = model.tr(task.time)
            return result
        }
    }

    private func planCard(tasks: [PlanTask], minutes: Int, planDone: Bool) -> some View {
        VStack(alignment: .leading, spacing: 14) {
            SectionHeader(title: model.tr("Today’s practice"), trailing: model.tr("About {count} min", ["count": model.number(minutes)]))
            ForEach(Array(tasks.enumerated()), id: \.element.id) { i, t in
                HStack(alignment: .top, spacing: 12) {
                    ZStack {
                        Circle().fill(t.done ? OS.teal : OS.surface).overlay(Circle().strokeBorder(t.done ? OS.teal : OS.control, lineWidth: 1.5))
                        if t.done { Image(systemName: "checkmark").font(.footnote.weight(.bold)).foregroundStyle(.white) } else { Text(model.number(i + 1)).font(.subheadline.weight(.bold)).foregroundStyle(OS.ink) }
                    }
                    .frame(width: 30, height: 30)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(model.tr(t.title)).font(.body.weight(.semibold)).foregroundStyle(OS.ink)
                        Text(model.tr(t.why)).font(.subheadline).foregroundStyle(OS.muted)
                        Text(model.tr(t.time)).font(.meta).foregroundStyle(OS.muted)
                    }
                }
                .accessibilityElement(children: .combine)
                .accessibilityLabel("\(t.done ? model.tr("Done:") + " " : "")\(t.title). \(t.why). \(t.time)")
                .accessibilityIdentifier("plan-\(t.key.rawValue)")
            }
            if planDone {
                VStack(alignment: .leading, spacing: 4) {
                    Label(model.tr("Today’s plan is done"), systemImage: "checkmark").font(.body.weight(.semibold)).foregroundStyle(OS.forest)
                    Text(model.tr("Come back tomorrow for new reviews.")).foregroundStyle(OS.ink)
                }
                .card(.ok, padding: 12)
            }
        }
        .card()
    }

    private func improveCard(_ s: Snapshot) -> some View {
        let unc = s.uncertainIds()
        let lastWr = s.lastEnglish(.writing)
        let saved = s.savedIds()
        return VStack(alignment: .leading, spacing: 8) {
            SectionHeader(title: model.tr("What to improve"))
            if unc.isEmpty && (lastWr == nil || lastWr?.outcome == .correct) && saved.isEmpty {
                Text(model.tr("Nothing yet.")).foregroundStyle(OS.muted)
            }
            VStack(spacing: 0) {
                if !unc.isEmpty {
                    NavigationLink(value: Destination.session(.weak)) { RowLabel(icon: "flag", title: model.data.profile.studyLanguage == .bn ? model.tr("Review {count} answers to try again", ["count": model.number(unc.count)]) : "Review \(unc.count) answer\(unc.count == 1 ? "" : "s") to try again", subtitle: model.tr("Not sure or missed"), tone: .amber) }
                }
                if let w = lastWr, w.outcome != .correct {
                    NavigationLink(value: Destination.writing) { RowLabel(icon: "pencil", title: model.tr("Writing: try one more sentence"), subtitle: model.tr("Last try {date}: {result}", ["date": model.localDay(w.at), "result": model.words.saved(w.text)])) }
                }
                if !saved.isEmpty {
                    NavigationLink(value: Destination.session(.saved)) { RowLabel(icon: "bookmark", title: model.data.profile.studyLanguage == .bn ? model.tr("{count} saved questions", ["count": model.number(saved.count)]) : "\(saved.count) saved question\(saved.count == 1 ? "" : "s")", subtitle: model.tr("Saved by you")) }
                }
            }
            .buttonStyle(.plain)
            if s.demo { Text(model.tr("Demo history, not real results.")).font(.meta).foregroundStyle(OS.muted) }
        }
        .card()
    }
}

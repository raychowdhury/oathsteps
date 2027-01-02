import OathStepsCore
import SwiftUI

struct MockView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    let kind: MockConfig.Kind
    @State private var attempt = ""
    @State private var revealed = false
    @State private var attemptId = newId()
    @State private var finished: MockState?
    @State private var confirmExit = false

    private var label: String { kind == .walkthrough ? "Sample walkthrough" : "Full-format mock" }
    private var active: MockState? {
        guard let o = model.data.openMock, o.config.kind == kind else { return nil }
        return o
    }

    var body: some View {
        Group {
            if let f = finished, let r = f.result {
                results(f, r)
            } else if let a = active {
                if a.status == .paused { paused(a) } else { running(a) }
            } else {
                intro
            }
        }
        .navigationTitle(model.tr("Practice"))
        .navigationBarTitleDisplayMode(.inline)
        .navigationBarBackButtonHidden(active?.status == .active && finished == nil)
        .toolbar {
            if active?.status == .active && finished == nil {
                ToolbarItem(placement: .topBarLeading) {
                    Button { confirmExit = true } label: { Label(model.tr(kind == .walkthrough ? "Exit walkthrough" : "Exit mock"), systemImage: "chevron.left") }
                        .accessibilityIdentifier("exit-mock")
                }
            }
        }
        .confirmationDialog(model.tr(kind == .walkthrough ? "Exit the walkthrough?" : "Exit the mock?"), isPresented: $confirmExit, titleVisibility: .visible) {
            Button(model.tr("Save and exit")) {
                if let a = active, let p = try? pauseMock(a) { model.update { $0.saveMock(p) } }
                model.say(model.tr("{label} saved. Resume it from Practice.", ["label": model.tr(label)]))
                dismiss()
            }
            .accessibilityIdentifier("pause-mock")
            Button(model.tr("Keep going"), role: .cancel) {}
        } message: {
            Text(model.tr("Your answers are kept."))
        }
    }

    // MARK: Intro

    private var intro: some View {
        let s = model.snapshot
        let pool = s.mockPool()
        let canStart = kind == .walkthrough || s.route.key != .none
        let past = model.data.finishedMocks.filter { $0.config.kind == kind && $0.result != nil }.prefix(5)
        return Page {
            VStack(alignment: .leading, spacing: 8) {
                Text(model.tr(label)).font(.h1).foregroundStyle(OS.ink).accessibilityAddTraits(.isHeader)
                Tag(text: kind == .walkthrough ? "Practice format · not a full mock" : "Real stop rule for your path", tone: kind == .walkthrough ? .amber : .teal)
            }
            Text(kind == .walkthrough ? model.tr("5 questions. Answer, then mark yourself.") : model.tr("Up to {count} questions. Answer out loud, then mark yourself.", ["count": model.number(s.route.asked ?? 20)])).foregroundStyle(OS.ink)
            VStack(alignment: .leading, spacing: 4) {
                Text(model.tr("The real test for your path")).font(.meta).foregroundStyle(OS.muted)
                Text(model.tr(s.route.name)).font(.body.weight(.semibold))
                Text(model.tr(s.route.mock))
            }
            .foregroundStyle(OS.ink)
            .card(.guide)
            VStack(alignment: .leading, spacing: 8) {
                Label(model.tr("Stop and resume any time."), systemImage: "checkmark")
                Label(kind == .walkthrough ? model.tr("Ends early at {pass} correct or {stop} wrong.", ["pass": model.number(WALKTHROUGH_RULES.pass), "stop": model.number(WALKTHROUGH_RULES.stopIncorrect)]) : model.tr("Ends early when the result is decided, like the real interview. Unsure counts as not correct."), systemImage: "checkmark")
            }
            .foregroundStyle(OS.ink)
            let unscorable = pool.filter(\.unscorable).count
            if unscorable > 0 { Text(model.tr("{count} questions with changing answers are left out until you confirm them from an official source.", ["count": model.number(unscorable)])).font(.meta).foregroundStyle(OS.muted) }
            if !past.isEmpty {
                VStack(alignment: .leading, spacing: 8) {
                    SectionHeader(title: kind == .walkthrough ? "Past walkthroughs" : "Past mocks")
                    ForEach(Array(past), id: \.config.id) { m in
                        HStack {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(model.tr("{correct} of {total} correct", ["correct": model.number(m.result!.correct), "total": model.number(m.result!.attempted)])).font(.body.weight(.semibold))
                                Text(model.localDay(m.finishedAt)).font(.meta).foregroundStyle(OS.muted)
                            }
                            Spacer()
                            Text(model.tr("{incorrect} incorrect · {unsure} not sure", ["incorrect": model.number(m.result!.incorrect), "unsure": model.number(m.result!.uncertain)])).font(.meta).foregroundStyle(OS.muted)
                        }
                        .foregroundStyle(OS.ink)
                    }
                }
                .card()
            }
        }
        .safeAreaInset(edge: .bottom) {
            ActionBar {
                Button(model.tr(kind == .walkthrough ? "Start the walkthrough" : "Start the mock")) { begin(s, pool) }
                    .buttonStyle(.primary)
                    .disabled(!canStart)
                    .accessibilityIdentifier("start-mock")
            }
        }
    }

    private func begin(_ s: Snapshot, _ pool: [Candidate]) {
        let bank = practiceBank(s.route)
        let now = nowIso()
        guard let m = try? createMock(id: newId(), kind: kind, bank: bank, packVersion: model.content.pack(bank).version, special: kind == .full && s.route.special, pool: pool, seed: randomSeed(), now: now), let started = try? startMock(m, now: now) else {
            model.say("No scorable questions are available for this mock.")
            return
        }
        model.update { $0.saveMock(started) }
        attemptId = newId()
    }

    // MARK: Paused

    private func paused(_ a: MockState) -> some View {
        Page {
            VStack(alignment: .leading, spacing: 10) {
                Text(model.tr(kind == .walkthrough ? "Walkthrough paused" : "Mock paused")).font(.body.weight(.semibold))
                Text(model.tr("Question {current} of up to {total} · {answered} answered", ["current": model.number(a.index + 1), "total": model.number(a.config.rules.asked), "answered": model.number(a.answers.count)])).font(.meta).foregroundStyle(OS.muted)
                HStack {
                    Button(model.tr("End and see results")) {
                        let ended = abandonMock(a, now: nowIso())
                        model.update { $0.saveMock(ended) }
                        finished = ended
                    }
                    .buttonStyle(.neutralFill)
                    Button(model.tr("Resume")) {
                        if let r = try? resumeMock(a) { model.update { $0.saveMock(r) } }
                    }
                    .buttonStyle(.primarySmall)
                    .accessibilityIdentifier("resume-mock")
                }
            }
            .foregroundStyle(OS.ink)
            .card(.guide)
        }
    }

    // MARK: Running

    @ViewBuilder
    private func running(_ a: MockState) -> some View {
        if let qid = currentQuestionId(a), let q = model.content.question(qid) {
            let c = a.answers.filter { $0.outcome == .correct }.count
            let w = a.answers.filter { $0.outcome == .incorrect }.count
            let u = a.answers.filter { $0.outcome == .uncertain }.count
            let total = a.config.rules.asked
            let head = model.tr(q.requiredCount > 1 ? "Accepted answers · give {count}" : q.answers.count > 1 ? "Accepted answers · any one is enough" : "Accepted answer", ["count": model.number(q.requiredCount)])
            Page {
                VStack(alignment: .leading, spacing: 6) {
                    Text(model.tr("{label} · question {current} of up to {total}", ["label": model.tr(label), "current": model.number(a.index + 1), "total": model.number(total)])).font(.meta).foregroundStyle(OS.muted).accessibilityIdentifier("mock-position")
                    Text(model.tr("Correct {correct} · Incorrect {incorrect} · Not sure {unsure}", ["correct": model.number(c), "incorrect": model.number(w), "unsure": model.number(u)])).font(.meta).foregroundStyle(OS.muted).accessibilityIdentifier("mock-tally")
                    StepsBar(count: total, current: a.index)
                }
                VStack(alignment: .leading, spacing: 14) {
                    Text(q.prompt).font(.title2.weight(.semibold)).foregroundStyle(OS.ink).accessibilityIdentifier("mock-question")
                    ListenButton(text: q.prompt)
                    if !revealed {
                        TextField(model.tr("Say it out loud, or type it here"), text: $attempt, axis: .vertical)
                            .lineLimit(2...4)
                            .padding(12)
                            .background(OS.surface, in: RoundedRectangle(cornerRadius: 8))
                            .overlay(RoundedRectangle(cornerRadius: 8).strokeBorder(OS.control, lineWidth: 1.5))
                            .accessibilityLabel(model.tr("Your answer, optional"))
                    }
                }
                .card()
                if revealed {
                    VStack(alignment: .leading, spacing: 10) {
                        Text(head).font(.meta).foregroundStyle(OS.muted)
                        FlowChips(items: q.answers.map(\.text)).environment(\.locale, Locale(identifier: "en"))
                        if let rule = q.dynamic { Text(model.tr(rule.scope == .federal ? "This answer can change." : "Depends on where you live.")).foregroundStyle(OS.muted) }
                        if !attempt.isEmpty { (Text(model.tr("You wrote:") + " ").font(.meta).foregroundColor(OS.muted) + Text(attempt)).foregroundStyle(OS.ink) }
                    }
                    .card()
                }
            }
            .safeAreaInset(edge: .bottom) {
                ActionBar {
                    if !revealed {
                        Button(model.tr("Show answer")) { revealed = true }.buttonStyle(.primary).accessibilityIdentifier("mock-reveal")
                    } else {
                        HStack(spacing: 8) {
                            markButton("Correct", "checkmark", primary: true) { mark(a, .correct) }.accessibilityIdentifier("mock-correct")
                            markButton("Incorrect", "arrow.counterclockwise") { mark(a, .incorrect) }.accessibilityIdentifier("mock-incorrect")
                            markButton("Not sure", "flag") { mark(a, .uncertain) }.accessibilityIdentifier("mock-unsure")
                        }
                    }
                }
            }
        }
    }

    private func markButton(_ title: String, _ icon: String, primary: Bool = false, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            VStack(spacing: 4) {
                Image(systemName: icon)
                Text(model.tr(title)).font(.footnote.weight(.semibold))
            }
            .frame(maxWidth: .infinity, minHeight: 60)
            .foregroundStyle(primary ? .white : OS.ink)
            .background(primary ? OS.teal : OS.surface, in: RoundedRectangle(cornerRadius: 12))
            .overlay(RoundedRectangle(cornerRadius: 12).strokeBorder(primary ? OS.teal : OS.control, lineWidth: 1.5))
        }
        .buttonStyle(.plain)
    }

    private func mark(_ state: MockState, _ outcome: Outcome) {
        guard let qid = currentQuestionId(state) else { return }
        let at = nowIso()
        let attempt = PracticeAttempt(id: attemptId, questionId: qid, bank: state.config.bank, packVersion: state.config.packVersion, outcome: outcome, method: .mockSelf, prompted: false, context: .mock, mockId: state.config.id, at: at)
        guard let next = try? answerMock(state, outcome: outcome, at: at) else { return }
        model.update { d in
            d.recordAttempt(attempt)
            d.saveMock(next)
            if next.status == .finished { d.setChecklist(ChecklistEntry(itemId: "mock", completedAt: nowIso(), remind: false)) }
        }
        if next.status == .finished { finished = next }
        self.attempt = ""
        revealed = false
        attemptId = newId()
    }

    // MARK: Results

    private func results(_ m: MockState, _ r: MockResult) -> some View {
        let work = m.answers.filter { $0.outcome != .correct }.map(\.questionId)
        let stopNote = r.reason == .exhausted ? model.tr("All {count} questions asked.", ["count": model.number(r.asked)]) : r.reason == .abandoned ? model.tr("Ended early by you.") : r.reason == .reachedPass ? model.tr("Stopped early after {count} correct, like the real stop rule.", ["count": model.number(r.pass)]) : model.tr("Stopped early after {count} incorrect, like the real stop rule.", ["count": model.number(m.config.rules.stopIncorrect)])
        return Page {
            VStack(alignment: .leading, spacing: 4) {
                Text(model.tr(kind == .walkthrough ? "Walkthrough results" : "Mock results")).font(.h1).foregroundStyle(OS.ink).accessibilityAddTraits(.isHeader)
                Text(model.localDay(m.finishedAt) + " · " + (model.data.profile.studyLanguage == .en ? label.lowercased() : model.tr(label)) + (m.config.special ? " · " + model.tr("65/20 format") : "")).font(.meta).foregroundStyle(OS.muted)
            }
            VStack(alignment: .leading, spacing: 12) {
                (Text(model.number(r.correct) + " ").font(.largeTitle.weight(.bold)) + Text(model.tr("of {total} correct", ["total": model.number(r.attempted)])).font(.title3)).foregroundStyle(OS.ink).accessibilityIdentifier("mock-score")
                Text(stopNote).foregroundStyle(OS.muted).accessibilityIdentifier("mock-stop-note")
                HStack {
                    stat(r.attempted, "Attempted")
                    stat(r.incorrect, "Incorrect")
                    stat(r.uncertain, "Not sure")
                }
            }
            .card()
            VStack(alignment: .leading, spacing: 4) {
                Text(model.tr("Practice result only")).font(.body.weight(.semibold))
                if kind == .full { Text(model.tr(r.passed ? "Reached the passing mark ({count} correct)." : "Passing needs {count} correct.", ["count": model.number(r.pass)]) + " " + model.tr("Self-assessed, not a prediction.")).font(.meta) }
            }
            .foregroundStyle(OS.ink)
            .card(.amber)
            VStack(alignment: .leading, spacing: 8) {
                SectionHeader(title: "Question by question")
                ForEach(Array(m.answers.enumerated()), id: \.offset) { _, a in
                    HStack(alignment: .top) {
                        Text(model.content.question(a.questionId)?.prompt ?? "").foregroundStyle(OS.ink)
                        Spacer()
                        Tag(text: a.outcome == .correct ? "Correct" : a.outcome == .incorrect ? "Incorrect" : "Not sure", tone: a.outcome == .correct ? .ok : a.outcome == .incorrect ? .neutral : .amber)
                    }
                    .padding(.vertical, 4)
                }
            }
            .card()
        }
        .accessibilityIdentifier("mock-results")
        .safeAreaInset(edge: .bottom) {
            ActionBar {
                if !work.isEmpty {
                    NavigationLink(model.tr("Review the {count} to work on", ["count": model.number(work.count)]), value: Destination.session(.ids(work, "Review"))).buttonStyle(.primary).accessibilityIdentifier("mock-review")
                }
                Button(model.tr("Back to Practice")) { dismiss() }.buttonStyle(.secondaryFill)
            }
        }
    }

    private func stat(_ n: Int, _ label: String) -> some View {
        VStack(alignment: .leading) {
            Text(model.number(n)).font(.body.weight(.semibold)).foregroundStyle(OS.ink)
            Text(model.tr(label)).font(.meta).foregroundStyle(OS.muted)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }
}

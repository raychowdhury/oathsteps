import OathStepsCore
import SwiftUI

struct PracticeView: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        let s = model.snapshot
        let bank = practiceBank(s.route)
        let topics = model.content.topics(bank, special: s.route.special)
        let due = s.dueIds()
        let weak = s.weakIds()
        let review = model.content.pack(bank).review

        Page {
            TabHeading(title: "Practice", note: s.route.key == .none ? "Practicing the 2025 list until you add your filing date" : nil)
            Label {
                Text(model.tr("Official questions:")).bold() + Text(" " + model.tr(s.route.special ? "{count} from the USCIS list (65/20 set)." : "{count} from the USCIS list.", ["count": model.number(s.questions.count)]) + " ") + Text(model.tr(review.humanReviewed ? "Wording and answers are machine-checked and expert-reviewed." : "Wording and answers are machine-checked, not yet expert-reviewed."))
            } icon: {
                Image(systemName: "info.circle").foregroundStyle(OS.tealStrong)
            }
            .foregroundStyle(OS.ink)
            .card(.guide)
            if let open = model.data.openMock {
                HStack {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(model.tr(open.config.kind == .walkthrough ? "Walkthrough paused" : "Mock paused")).font(.body.weight(.semibold))
                        Text(model.tr("Question {current} of up to {total} · {answered} answered", ["current": model.number(open.index + 1), "total": model.number(open.config.rules.asked), "answered": model.number(open.answers.count)])).font(.meta).foregroundStyle(OS.muted)
                    }
                    Spacer()
                    NavigationLink(model.tr("Resume"), value: Destination.mock(open.config.kind)).buttonStyle(.primarySmall).fixedSize()
                }
                .foregroundStyle(OS.ink)
                .card(.guide)
            }
            VStack(alignment: .leading, spacing: 10) {
                SectionHeader(title: "Due for review", trailing: model.tr("{count} due", ["count": model.number(due.count)]))
                if due.isEmpty {
                    Text(model.tr("Nothing due right now.")).foregroundStyle(OS.muted)
                } else {
                    Text(model.tr("Reviewing after a gap helps answers stick.")).foregroundStyle(OS.muted)
                    NavigationLink(model.tr("Review {count} now", ["count": model.number(due.count)]), value: Destination.session(.review)).buttonStyle(.primarySmall).fixedSize()
                }
            }
            .card()
            .accessibilityIdentifier("due-section")
            VStack(alignment: .leading, spacing: 4) {
                SectionHeader(title: "Topics")
                ForEach(topics) { t in
                    NavigationLink(value: Destination.session(.topic(t.subsection))) { TopicRow(topic: t, data: model.data) }
                        .buttonStyle(.plain)
                    if t.id != topics.last?.id { Divider() }
                }
            }
            .card()
            weakCard(weak: weak)
            VStack(alignment: .leading, spacing: 12) {
                SectionHeader(title: "Mock tests")
                VStack(alignment: .leading, spacing: 6) {
                    Text(model.tr("Sample walkthrough · 5 questions")).font(.body.weight(.semibold))
                    Text(model.tr("Answer, then check yourself.")).foregroundStyle(OS.muted)
                    NavigationLink(model.tr("Start walkthrough"), value: Destination.mock(.walkthrough)).buttonStyle(.primarySmall).fixedSize().accessibilityIdentifier("start-walkthrough")
                }
                Divider()
                VStack(alignment: .leading, spacing: 6) {
                    HStack {
                        Text(model.tr("Full-format mock")).font(.body.weight(.semibold))
                        if s.route.key == .none { Tag(text: "Needs your test version", tone: .neutral) }
                    }
                    Text(model.tr(s.route.mock)).foregroundStyle(OS.muted)
                    if s.route.key != .none {
                        NavigationLink(model.tr("Start full-format mock"), value: Destination.mock(.full)).buttonStyle(.secondary).fixedSize().accessibilityIdentifier("start-full-mock")
                    } else {
                        Text(model.tr("Add your filing date in Settings or on Today.")).font(.meta).foregroundStyle(OS.muted)
                    }
                }
            }
            .foregroundStyle(OS.ink)
            .card()
            howToPractice
        }
        .navigationTitle(model.tr("Practice"))
        .navigationBarTitleDisplayMode(.inline)
        .toolbar { SettingsToolbar() }
    }

    private func weakCard(weak: [String]) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            SectionHeader(title: "Needs work and saved", trailing: model.tr("{count} questions", ["count": model.number(weak.count)]))
            if weak.isEmpty { Text(model.tr("Nothing here yet.")).foregroundStyle(OS.muted) }
            ForEach(weak.prefix(20), id: \.self) { id in
                if let q = model.content.question(id) {
                    let r = model.data.reviewStates[id]
                    let tag = (r?.seenCount ?? 0) == 0 ? "Not practiced" : r?.lastOutcome == .uncertain ? "Not sure" : r?.lastOutcome == .incorrect ? "Review again" : "Got it last time"
                    NavigationLink(value: Destination.session(.ids([id], "Question"))) {
                        HStack {
                            VStack(alignment: .leading, spacing: 6) {
                                Text(q.prompt).foregroundStyle(OS.ink).multilineTextAlignment(.leading)
                                HStack(spacing: 6) {
                                    Tag(text: tag, tone: r?.lastOutcome == .uncertain ? .amber : .neutral)
                                    if model.data.bookmarks[id] != nil { Tag(text: "Saved") }
                                }
                            }
                            Spacer()
                            Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(OS.control)
                        }
                        .padding(.vertical, 6)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                }
            }
            if !weak.isEmpty {
                NavigationLink(model.tr("Practice all of these"), value: Destination.session(.weak)).buttonStyle(.secondary).fixedSize()
            }
        }
        .card()
    }

    private var howToPractice: some View {
        @Bindable var model = model
        let mode = model.data.profile.mode
        return VStack(alignment: .leading, spacing: 12) {
            SectionHeader(title: "How to practice")
            Text(model.tr("Answer mode")).font(.subheadline.weight(.semibold)).foregroundStyle(OS.ink)
            Picker(model.tr("Answer mode"), selection: Binding(get: { mode }, set: { m in model.update { $0.updateProfile { $0.mode = m } } })) {
                Text(model.tr("Recall (recommended)")).tag(PracticeMode.recall)
                Text(model.tr("Multiple choice")).tag(PracticeMode.choice)
            }
            .pickerStyle(.segmented)
            Text(model.tr(mode == .recall ? "Like the interview. Counts toward progress." : "Easier. Doesn’t count toward progress.")).font(.meta).foregroundStyle(OS.muted)
            Toggle(model.tr("Read questions aloud"), isOn: Binding(get: { model.data.profile.autoplay }, set: { v in model.update { $0.updateProfile { $0.autoplay = v } } }))
                .tint(OS.teal)
                .foregroundStyle(OS.ink)
        }
        .card()
    }
}

/// A topic row with six dots: filled = share answered correctly last time, dark = share that needs another try.
private struct TopicRow: View {
    @Environment(AppModel.self) private var model
    let topic: Topic
    let data: AppData

    var body: some View {
        let total = Double(topic.questionIds.count)
        let states = topic.questionIds.map { data.reviewStates[$0] }
        let seen = states.filter { ($0?.seenCount ?? 0) > 0 }.count
        let done = Int((Double(states.filter { $0?.lastOutcome == .correct }.count) / total * 6).rounded())
        let now = Int((Double(states.filter { ($0?.seenCount ?? 0) > 0 && $0?.lastOutcome != .correct }.count) / total * 6).rounded())
        HStack(spacing: 10) {
            VStack(alignment: .leading, spacing: 2) {
                Text(model.tr(topic.subsection)).font(.body.weight(.semibold)).foregroundStyle(OS.ink).multilineTextAlignment(.leading)
                Text(model.tr("Seen {seen} of {total} questions", ["seen": model.number(seen), "total": model.number(topic.questionIds.count)])).font(.meta).foregroundStyle(OS.muted)
            }
            Spacer()
            HStack(spacing: 3) {
                ForEach(0..<6, id: \.self) { k in
                    Capsule().fill(k < done ? OS.teal : k < done + now ? OS.ink.opacity(0.75) : OS.line).frame(width: 10, height: 5)
                }
            }
            .accessibilityHidden(true)
            Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(OS.control)
        }
        .padding(.vertical, 8)
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }
}

import OathStepsCore
import SwiftUI

/// What the learner has practiced, in counts with their definitions. Never a prediction or percentage.
struct ReadinessView: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        let s = model.snapshot
        let den = s.questions.count
        let seen = s.encountered()
        let unsure = s.uncertainIds()
        let mocks = s.data.finishedMocks.filter { $0.result != nil && $0.finishedAt != nil }.sorted { $0.finishedAt! > $1.finishedAt! }.prefix(3)
        let bankNote = s.route.key == .none ? model.tr("Practicing the 2025 list ({count} questions) until you add your filing date.", ["count": model.number(den)]) : model.tr(den == 1 ? "Full list for your path: {count} question." : "Full list for your path: {count} questions.", ["count": model.number(den)])

        Page {
            VStack(alignment: .leading, spacing: 6) {
                Text(model.tr("Readiness details")).font(.h1).foregroundStyle(OS.ink).accessibilityAddTraits(.isHeader)
                Text(model.tr("What you’ve practiced. Not a prediction.")).foregroundStyle(OS.muted)
            }
            if s.demo { Tag(text: "Includes illustrative demo history", tone: .amber) }
            count(seen, of: den, title: "Questions you’ve seen", help: "Practiced at least once.", meta: bankNote, id: "rd-seen") {
                if seen == 0 { NavigationLink(model.tr("Start practicing"), value: Destination.session(.daily)).buttonStyle(.secondary) }
            }
            count(s.delayedRecalled(), of: den, title: "Recalled after a gap", help: "From memory, no hints, a day or more later.", meta: "Checked by you or a matched answer.", id: "rd-delayed") {}
            count(unsure.count, of: nil, title: "Answers to try again", help: "Marked not sure or review again.", meta: nil, id: "rd-unsure") {
                if !unsure.isEmpty { NavigationLink(model.tr("Review these now"), value: Destination.session(.weak)).buttonStyle(.secondary) }
            }
            VStack(alignment: .leading, spacing: 10) {
                SectionHeader(title: "Recent practice mocks")
                Text(model.tr("Last three. Practice only.")).foregroundStyle(OS.muted)
                if mocks.isEmpty {
                    Text(model.tr("No mocks yet.")).font(.meta).foregroundStyle(OS.muted)
                    NavigationLink(model.tr("Try the sample walkthrough"), value: Destination.mock(.walkthrough)).buttonStyle(.secondary)
                }
                ForEach(Array(mocks), id: \.config.id) { m in
                    let r = m.result!
                    HStack(alignment: .top) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(model.tr(m.config.kind == .walkthrough ? "Sample walkthrough" : m.config.special ? "Full-format mock · 65/20" : "Full-format mock")).font(.body.weight(.semibold))
                            Text(model.localDay(m.finishedAt)).font(.meta).foregroundStyle(OS.muted)
                        }
                        Spacer()
                        VStack(alignment: .trailing, spacing: 2) {
                            Text(model.tr("{correct} of {total} correct", ["correct": model.number(r.correct), "total": model.number(r.attempted)])).font(.body.weight(.semibold))
                            Text(model.tr("{incorrect} incorrect · {unsure} not sure", ["incorrect": model.number(r.incorrect), "unsure": model.number(r.uncertain)])).font(.meta).foregroundStyle(OS.muted)
                        }
                    }
                    .foregroundStyle(OS.ink)
                    .padding(.top, 8)
                    .overlay(alignment: .top) { Divider() }
                    .accessibilityElement(children: .combine)
                }
            }
            .card()
            VStack(alignment: .leading, spacing: 10) {
                SectionHeader(title: "English tasks")
                Text(model.tr("Your own checks, not official scores.")).foregroundStyle(OS.muted)
                english("Reading", icon: "text.book.closed", s.lastEnglish(.reading), id: "rd-reading")
                english("Writing", icon: "pencil", s.lastEnglish(.writing), id: "rd-writing")
                NavigationLink(model.tr("Practice reading"), value: Destination.reading).buttonStyle(.ghost)
            }
            .card()
        }
        .navigationTitle(model.tr("Readiness"))
        .navigationBarTitleDisplayMode(.inline)
    }

    private func count<Extra: View>(_ n: Int, of den: Int?, title: String, help: String, meta: String?, id: String, @ViewBuilder extra: () -> Extra) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .firstTextBaseline, spacing: 6) {
                Text(model.number(n)).font(.largeTitle.weight(.bold)).foregroundStyle(OS.ink)
                if let den { Text(model.tr("of {total}", ["total": model.number(den)])).font(.headline).foregroundStyle(OS.muted) }
            }
            .accessibilityElement(children: .combine)
            .accessibilityIdentifier(id)
            Text(model.tr(title)).font(.h2).foregroundStyle(OS.ink).accessibilityAddTraits(.isHeader)
            Text(model.tr(help)).foregroundStyle(OS.muted)
            if let meta { Text(model.tr(meta)).font(.meta).foregroundStyle(OS.muted) }
            extra()
        }
        .card()
    }

    private func english(_ title: String, icon: String, _ rec: EnglishTaskRecord?, id: String) -> some View {
        HStack(spacing: 12) {
            IconTile(systemImage: icon)
            VStack(alignment: .leading, spacing: 2) {
                Text(model.tr(title)).font(.body.weight(.semibold)).foregroundStyle(OS.ink)
                Text(rec.map { model.tr("Last: {date} · {result}", ["date": model.localDay($0.at), "result": model.words.saved($0.text)]) } ?? model.tr("Not practiced yet")).font(.meta).foregroundStyle(OS.muted).accessibilityIdentifier(id)
            }
        }
        .accessibilityElement(children: .combine)
    }
}

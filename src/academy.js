import './academy.css'
import { scope, moveProbe } from './signalScope.js'
import { sample } from './diagnosticLabs.js'
import { icon, esc } from './ui.js'
import {
  coreCount,
  complete,
  subjects,
  tickets,
  byId,
  restoreAcademy,
  progress,
  begin,
  choices,
  stepCase
} from './lessons.js'

const button = (action, label, cls = 'btn', disabled = false) =>
  `<button type="button" class="${cls}" data-study="${action}" ${disabled ? 'disabled' : ''}>${label}</button>`
const lead = label => `<div class="kicker">${label}</div>`
const mechanismNames = {
  engine: 'Engine',
  gearbox: 'Gearbox',
  brakes: 'Brakes',
  cooling: 'Cooling',
  suspension: 'Suspension',
  tires: 'Tires',
  driveline: 'Driveline',
  intake: 'Air intake',
  wiring: 'Wiring',
  exhaust: 'Exhaust',
  boost: 'Turbo',
  laptop: 'Scan data'
}
const goBack = () => button('home', icon('ArrowLeft', 16) + ' All subjects', 'txt')
const check = () => icon('CircleCheck', 18)
const levels = ['Fundamentals', 'Fault tracing', 'Challenge', 'Signal lab', 'Applied diagnosis']
function segments(subject, data) {
  return `<span class="ac-bars" aria-hidden="true">${subject.cases.map(c => `<i class="${data.scores[c.id] === 100 ? 'clean' : data.scores[c.id] ? 'done' : ''}"></i>`).join('')}</span>`
}
function course(subject, data) {
  const count = subject.cases.filter(c => data.scores[c.id]).length
  const badge = coreCount(subject, data) === 3
  return button(
    'topic:' + subject.id,
    `
   <span class="ac-symbol">${icon(subject.icon, 26)}</span><span class="ac-id">${subject.id}</span>
   <span class="ac-course-info"><strong>${subject.title}</strong><span>${subject.summary}</span></span>
   <span class="ac-trail">${icon('ChevronRight', 19)}</span>
   <span class="ac-course-footer">${segments(subject, data)}${(badge ? icon('Trophy', 15) : '') + (complete(subject, data) ? 'All 5 solved' : count + ' / ' + subject.cases.length + ' solved')}</span>
 `,
    'ac-course' + (badge ? ' ac-earned' : '')
  )
}
const intro = `<details class="ac-guide"><summary>${icon('Info', 16)} About ASE and game progress</summary>
 <p>Finish cases 01–03 in a subject for its Revline badge and all five to complete the subject. Signal labs let you compare measurements on a chart. Each solved case earns 80 experience points (XP), plus 20 for getting both decisions right without a retry. Replay a case to earn any missing points.</p>
 <p>These original exercises give practice with topics from the National Institute for Automotive Service Excellence (ASE). They grant no credential, training credit or work experience. All readings and limits apply only to these simulated vehicles.</p>
 <p>ASE recognizes Master Automobile Technicians with current certifications in A1 through A8. A9 is an optional diesel specialty. A-series certification normally requires two years of relevant full-time repair experience or its equivalent. ASE may credit qualifying training. Certifications renew on a five-year cycle.</p>
 <div class="ac-links"><a href="https://ase.com/tests/a1-a9/" target="_blank" rel="noopener noreferrer">ASE test series ↗</a><a href="https://workexp.ase.com/FormInstr.aspx" target="_blank" rel="noopener noreferrer">Experience requirements ↗</a><a href="https://ase.com/wp-content/uploads/ASE_Automobile_Study_Guide.pdf" target="_blank" rel="noopener noreferrer">Official study guide ↗</a></div></details>`

function trainingBar(data) {
  const { count, xp, clean, badges } = progress(data)
  const next =
    tickets.find(t => !data.scores[t.id]) || tickets.find(t => data.scores[t.id] === 80) || tickets[0]
  const pending = data.run && byId.get(data.run.ids[data.run.index])
  const target = pending || next
  const label = pending ? 'Resume' : count ? 'Continue' : 'Start'
  const segment = tickets.map(item => `<i class="${data.scores[item.id] ? 'done' : ''}"></i>`).join('')
  return `<section class="ac-summary">
   <div class="ac-status">
    <div class="ac-numbers">
      <div><strong>${xp.toLocaleString('en-US')}</strong><small>XP</small></div>
      <div><strong>${count}<em>/${tickets.length}</em></strong><small>Cases solved</small></div>
      <div><strong>${clean}</strong><small>Clean runs</small></div>
      <div><strong>${badges}<em>/9</em></strong><small>Badges</small></div>
    </div>
    <div class="ac-progress" aria-hidden="true">${segment}</div>
   </div>
   <div class="ac-ready">
    ${button(pending ? 'resume' : 'case:' + next.id, label + ' · ' + esc(target.title) + icon('ArrowRight', 18), 'btn primary')}
    ${button('mix', icon('Trophy', 17) + ' Mixed challenge', 'btn compact', count < 3)}
    <small>${count < 3 ? 'Solve ' + (3 - count) + ' more ' + (count === 2 ? 'case' : 'cases') + ' to unlock the challenge.' : 'Five subjects · Best clean score ' + data.best + ' / 5'}</small>
   </div>
 </section>`
}
function home(data, filter) {
  const missed = tickets.filter(t => data.scores[t.id] === 80)
  const pick = filter === 'labs' ? subjects.map(s => s.cases.find(c => c.trace)) : missed
  const choices = [
    ['subjects', 'Subjects'],
    ['labs', 'Signal labs'],
    ['review', 'Review · ' + missed.length]
  ]
  const list =
    filter === 'subjects'
      ? subjects.map(s => course(s, data)).join('')
      : pick
          .map(t =>
            button(
              data.run?.ids.length === 1 && data.run.ids[0] === t.id ? 'resume' : 'case:' + t.id,
              `<span class="ac-symbol">${icon(t.trace ? 'Activity' : 'RotateCcw', 23)}</span><span class="ac-id">${t.subject}</span>
    <span class="ac-course-info"><strong>${t.title}</strong><span>${t.trace ? t.trace.input + ' · ' + t.trace.unit : t.complaint}</span></span>
    <span class="ac-trail">${icon('ChevronRight', 19)}</span>
    <span class="ac-course-footer">${data.scores[t.id] ? data.scores[t.id] + ' XP · Replay' : 'Open lab'}</span>`,
              'ac-course'
            )
          )
          .join('')

  return `<div class="ac-title"><div>${lead('ASE A1–A9 practice')}<h1>Technician academy</h1></div>
 <p>Read reports, measure signals and verify repairs. <br>Original practice cases. No ASE certification or credit.</p></div>
 ${trainingBar(data)}
 <div class="ac-row ac-filters"><h2>Practice bay</h2><div>${choices.map(([id, name]) => `<button type="button" data-study="filter:${id}" aria-pressed="${id === filter}">${name}</button>`).join('')}</div></div>
 <p class="ac-tip">${filter === 'labs' ? 'Compare traces and find the largest difference. Each signal lab is case 04 in its subject.' : filter === 'subjects' ? 'Cases 01–03 earn a badge. Complete the signal lab and applied diagnosis to finish all five.' : 'Replay an 80 XP case without a retry to earn the remaining 20 XP.'}</p>
 <div class="ac-grid">${list || '<p>Nothing to review yet. Cases solved with a retry will appear here.</p>'}</div>${intro}`
}
function topicPage(subject, data) {
  const solved = coreCount(subject, data)
  return `${goBack()}<div class="ac-topic-heading">${lead(subject.id + ' / ' + (subject.id === 'A9' ? 'Diesel specialty' : 'Automobile practice'))}
 <h1>${subject.title}</h1><p>${subject.summary}</p></div>
 <div class="ac-topic-list"><div class="ac-row"><h2>Shop cases</h2>
 <span class="ac-badge">${icon('Trophy', 17)} ${complete(subject, data) ? 'Badge earned · All 5 solved' : solved === 3 ? 'Badge earned' : solved + ' / 3 for badge'}</span></div>
 ${subject.cases
   .map((c, i) => {
     const score = data.scores[c.id],
       pending = data.run?.ids.length === 1 && data.run.ids[0] === c.id
     return button(
       pending ? 'resume' : 'case:' + c.id,
       `
 <span class="ac-index">0${i + 1}</span><span class="ac-card-copy"><small>${levels[i]} · ${mechanismNames[c.mechanism]}</small><strong>${c.title}</strong><span>${c.complaint}</span></span>
 <span class="ac-points">${pending ? 'Resume' : score ? score + ' XP · Replay' : 'Start'} ${icon('ChevronRight', 17)}</span>`,
       'ac-ticket'
     )
   })
   .join('')}</div>`
}
function evidence(item, run) {
  return `<div class="ac-files">
 ${item.checks
   .map(([label, value], i) => {
     const seen = run.seen & (1 << i)
     if (seen)
       return `<div class="ac-report seen" tabindex="-1" data-result="${i}">
     <span class="ac-report-head">${check()} ${label}</span><span>${value}</span></div>`
     if (item.trace && i === 1) return ''
     return button(
       'check:' + i,
       `<span class="ac-report-head">${icon('Search', 17)} ${label}${icon('Plus', 15)}</span>
         <span>View test result</span>`,
       'ac-report'
     )
   })
   .join('')}</div>`
}
function feedback(item, run, data) {
  if (run.pick === null) return ''
  const right = run.pick === 0
  const complete = right && run.phase === 1
  const message = run.phase ? item.verifyNote : item.diagnoses[run.pick][1]
  const subject = subjects.find(s => s.id === item.subject)
  const badge = complete && coreCount(subject, data) === 3
  const label = complete
    ? run.miss
      ? 'Case solved'
      : 'Clean run'
    : right
      ? 'Diagnosis confirmed'
      : 'Recheck the evidence'
  const nextLabel =
    run.phase === 0
      ? 'Verify repair'
      : run.ids.length === 1
        ? 'Back to cases'
        : run.index === 4
          ? 'Challenge results'
          : 'Next case'
  return `<div class="ac-feedback ${right ? 'good' : 'bad'}" tabindex="-1" role="status">
 <strong>${right ? check() : icon('CircleAlert', 18)}${label}${complete ? ' · ' + (run.gain ? '+' + run.gain + ' XP' : 'Best ' + data.scores[item.id] + ' XP') : ''}</strong>
 <p>${message}</p>${badge ? `<div class="ac-badge">${icon('Trophy', 18)}${subject.id} badge earned${subject.cases.every(c => data.scores[c.id]) ? ' · All 5 solved' : ''}</div>` : ''}
 ${right ? button('next', nextLabel + icon('ArrowRight', 17), 'btn primary compact') : button('retry', icon('RotateCcw', 17) + ' Try again', 'btn compact')}
 </div>`
}
function casePage(data) {
  const run = data.run,
    item = byId.get(run.ids[run.index])
  const subject = subjects.find(s => s.id === item.subject)
  const mixed = run.ids.length > 1
  const ready = run.seen === 3
  const list = choices(run)
  const correct = run.pick === 0
  const question = run.phase ? 'Which result verifies the repair?' : 'Which diagnosis fits the evidence?'
  return `<div class="ac-row ac-back">${mixed ? goBack() : button('topic:' + subject.id, icon('ArrowLeft', 16) + ' ' + subject.id + ' cases', 'txt')}
 <small>${mixed ? 'Mixed challenge · ' + (run.index + 1) + ' / 5' : 'Practice · Up to 100 XP'}</small></div>
 <div class="ac-topic-heading">${lead(subject.id + ' / ' + subject.title)}<h1>${item.title}</h1></div>
 <div class="ac-bench">
 <section class="ac-block">
 <h2>${icon('Wrench', 19)} Service request</h2>
 <p class="ac-complaint">${item.complaint}</p>
 ${evidence(item, run)}
 ${item.trace ? scope(item, run) : ''}
 ${button('inspect', icon('Boxes', 18) + ' Inspect in 3D · ' + mechanismNames[item.mechanism], 'txt ac-inspect')}
 ${item.subject === 'A9' ? button('diesel', icon('Engine', 18) + ' Explore diesel combustion', 'txt ac-inspect') : ''}
 </section>
 <section class="ac-block ac-decide">
 <div class="ac-steps">${['Read reports', 'Diagnose', 'Verify'].map((name, i) => `<span class="${(!ready ? 0 : run.phase + 1) === i ? 'active' : ''}">${i + 1} ${name}</span>`).join('')}</div>
 ${run.phase ? `<small>Diagnosis · ${item.diagnoses[0][0]}</small>` : ''}
 <h3 tabindex="-1">${question}</h3>
 ${ready ? '' : `<p class="ac-wait">${item.trace ? ['Open the shop report and record the largest signal gap.', 'Record the largest gap on the chart.', 'Open the shop report.'][run.seen] : 'Open both test reports to make your first decision.'}</p>`}
 <div class="ac-options">${list.map(({ index, text }, i) => button('answer:' + i, `<span>${String.fromCharCode(65 + i)}</span>${esc(text)}${index === run.pick ? (correct ? check() : icon('X', 18)) : ''}`, 'ac-answer' + (run.pick === index ? (correct ? ' right' : ' wrong') : ''), !ready || run.pick !== null)).join('')}</div>
 ${feedback(item, run, data)}
 ${item.intro ? `<aside class="ac-theory"><strong>How it works</strong><p>${item.intro}</p></aside>` : ''}
 </section></div>
 <p class="ac-note">Simulated reports only. Use the vehicle’s service information and trained supervision for real repairs.</p>`
}
function recap(score, data) {
  return `<div class="ac-recap">${icon('Trophy', 46)}${lead('Mixed challenge complete')}<h1>${score} / 5 clean</h1>
 <p>Five cases solved. Best clean score ${data.best} / 5. You now have ${progress(data).xp} XP.</p>
 <div class="row">${button('mix', 'New challenge', 'btn primary')}${button('home', 'All subjects')}</div></div>`
}

export function mountAcademy(root, state, save, inspect) {
  const data = (state.academy = restoreAcademy(state.academy))
  let filter = 'subjects',
    view = 'home',
    subject,
    score = 0
  function draw(focus) {
    root.innerHTML = `<div class="page academy">${view === 'home' ? home(data, filter) : view === 'topic' ? topicPage(subject, data) : view === 'case' ? casePage(data) : recap(score, data)}</div>`
    if (!focus) return
    const target = root.querySelector(focus)
    if (!target) return
    if (focus === 'h1') target.tabIndex = -1
    target.focus({ preventScroll: true })
    if (focus === 'h1') window.scrollTo(0, 0)
    else target.scrollIntoView({ block: 'nearest' })
  }
  function click(event) {
    const control = event.target.closest('[data-study]')
    if (!control || control.disabled || !root.contains(control)) return
    const [action, key] = control.dataset.study.split(':')
    let focus = 'h1'
    if (action === 'filter') {
      filter = key
      focus = '[data-study="filter:' + filter + '"]'
    } else if (action === 'home') view = 'home'
    else if (action === 'topic') {
      subject = subjects.find(s => s.id === key)
      view = 'topic'
    } else if (action === 'case' || action === 'mix') {
      if (action === 'mix' && progress(data).count < 3) return
      begin(data, key)
      view = 'case'
      save()
    } else if (action === 'resume' && data.run) view = 'case'
    else if (view === 'case' && data.run) {
      const run = data.run,
        item = byId.get(run.ids[run.index])
      if (action === 'diesel') return inspect('engine', 'diesel')
      if (action === 'inspect') return inspect(item.mechanism, item.id === 'A1-1' ? 'gasoline' : null)
      if (action === 'repair') {
        const show = control.getAttribute('aria-pressed') !== 'true'
        control.setAttribute('aria-pressed', show)
        control.textContent = show ? 'Show original fault' : 'Simulate repaired trace'
        return moveProbe(root, item.trace)
      }
      const index = Number(root.querySelector('#sample-index')?.value)
      if (item.trace && action === 'check' && key === '1' && index !== item.trace.target) {
        const gap = sample(item.trace, index).gap
        root.querySelector('.ac-try').textContent =
          `Gap of ${gap} ${item.trace.unit}. Another sample has a larger gap. Compare the vertical distance between the lines.`
        return
      }
      if (item.trace && action === 'check' && key === '0' && !(run.seen & 2)) {
        stepCase(data, action, 0)
        save()
        draw('[data-result="0"]')
        root.querySelector('#sample-index').value = index
        moveProbe(root, item.trace)
        return
      }
      const done = stepCase(data, action, Number(key), index)
      if (done) {
        if (run.ids.length === 5) {
          view = 'recap'
          score = run.clean
        } else {
          subject = subjects.find(s => s.id === item.subject)
          view = 'topic'
        }
      } else if (action === 'answer') focus = '.ac-feedback'
      else if (action === 'check') focus = '[data-result="' + key + '"]'
      else if (action === 'retry' || (action === 'next' && run.phase === 1)) focus = '.ac-decide h3'
      save()
    }
    draw(focus)
  }
  function input(event) {
    if (event.target.id === 'sample-index' && data.run)
      moveProbe(root, byId.get(data.run.ids[data.run.index]).trace)
  }
  root.addEventListener('input', input)
  root.addEventListener('click', click)
  draw()
  return () => {
    root.removeEventListener('click', click)
    root.removeEventListener('input', input)
  }
}

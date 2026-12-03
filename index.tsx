import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Download, RotateCcw, Recycle, ShieldCheck, AlertTriangle, FileText, Sparkles, Loader2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CaciWheel, goalIcons } from '@/components/caci-wheel';
import { calculateCaci, goals, profiles, scoreLabels, overallRingLegend, scoreTierNames, type Score, type Profile } from '@/lib/caci';
import { assessMethod } from '@/lib/ai/assess.functions';
import { extractTextFromFile } from '@/lib/extract-text';
import { ReportExport } from '@/components/report-export';
import { createReport, type AssessmentReport } from '@/lib/report';
import { downloadBlob, pictogramPng } from '@/lib/download';
import logoAsset from '@/assets/amcs-logo.png.asset.json';

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: 'AMCS — Analytical Method Circularity Score' },
    { name: 'description', content: 'Assess analytical method circularity across 12 goals with manuscript-based scoring, stakeholder weighting, and a circular pictogram.' },
    { property: 'og:title', content: 'AMCS — Analytical Method Circularity Score' },
    { property: 'og:description', content: 'Evaluate all 12 goals of circular analytical chemistry and generate your method’s circularity pictogram.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: Index,
});

function Index() {
  const [scores, setScores] = useState<(Score | null)[]>(Array(12).fill(null));
  const [evidence, setEvidence] = useState<string[]>(Array(12).fill(''));
  const [values, setValues] = useState<string[]>(Array(12).fill(''));
  const [active, setActive] = useState(0);
  const [profile, setProfile] = useState<Profile>('research');
  const [method, setMethod] = useState('');
  const [evaluator, setEvaluator] = useState('');
  const [showSummary, setShowSummary] = useState(false);
  const [suggested, setSuggested] = useState<boolean[]>(Array(12).fill(false));
  const [aiBusy, setAiBusy] = useState(false);
  const [pngBusy, setPngBusy] = useState(false);
  const [pngError, setPngError] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportSnapshot, setReportSnapshot] = useState<AssessmentReport | null>(null);
  const [aiError, setAiError] = useState('');
  const [aiDone, setAiDone] = useState(false);
  const [aiReading, setAiReading] = useState(false);
  const [aiFileName, setAiFileName] = useState('');
  const [aiDocText, setAiDocText] = useState('');
  const wheelRef = useRef<SVGSVGElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const result = calculateCaci(scores, profile);
  const completed = scores.filter(s => s !== null).length;
  const goal = goals[active]; const Icon = goalIcons[active] ?? Recycle;
  const weight = profiles[profile].weights[active];
  const updateText = (value: string, setter: typeof setEvidence) => setter(prev => prev.map((entry, i) => i === active ? value : entry));
  const reset = () => {
    if (completed > 0 && !window.confirm('Clear this assessment and start a new method? Download the report first to keep a copy.')) return;
    setScores(Array(12).fill(null)); setEvidence(Array(12).fill('')); setValues(Array(12).fill('')); setMethod(''); setEvaluator(''); setActive(0); setShowSummary(false);
    setSuggested(Array(12).fill(false)); setAiDone(false); setAiError(''); setAiFileName(''); setAiDocText('');
  };
  const onAiFile = async (file: File | undefined) => {
    if (!file) return;
    setAiError(''); setAiDone(false); setAiDocText(''); setAiFileName(''); setAiReading(true);
    try {
      const text = await extractTextFromFile(file);
      setAiDocText(text); setAiFileName(file.name);
    } catch (error) {
      setAiDocText(''); setAiFileName('');
      setAiError(error instanceof Error ? error.message : 'Could not read that file.');
    } finally {
      setAiReading(false);
    }
  };
  const suggestWithAi = async () => {
    setAiBusy(true); setAiError(''); setAiDone(false);
    try {
      const { suggestions } = await assessMethod({ data: { method, profile, documentText: aiDocText } });
      setScores(suggestions.map(s => s.score));
      setValues(suggestions.map(s => s.metric_value));
      setEvidence(suggestions.map(s => `[AI suggestion · ${s.confidence} confidence] ${s.evidence}${s.source_quote ? ` Source: “${s.source_quote}”` : ''}`));
      setSuggested(Array(12).fill(true));
      setActive(0); setShowSummary(false); setAiDone(true);
    } catch (error) {
      setAiError(error instanceof Error ? error.message : 'AI assessment failed. Please try again.');
    } finally {
      setAiBusy(false);
    }
  };
  const exportReport = () => {
    if (!result) return;
    setReportSnapshot(createReport({ method, evaluator, profile, scores, values, evidence, suggested }));
    setReportOpen(true);
  };
  const getPictogram = async () => {
    const wheel = wheelRef.current;
    if (!wheel || !result) throw new Error('Complete the assessment before downloading.');
    return pictogramPng(wheel, `${method || 'Analytical method'} — AMCS ${result.percentage.toFixed(2)}%`);
  };
  const exportPng = async () => {
    const wheel = wheelRef.current;
    if (!wheel || !result || pngBusy) return;
    setPngBusy(true); setPngError('');
    try {
      downloadBlob(await getPictogram(), 'amcs-pictogram.png');
    } catch (error) {
      setPngError(error instanceof Error ? error.message : 'Could not download the pictogram. Please try again.');
    } finally {
      setPngBusy(false);
    }
  };
  if (!goal) return null;
  return (
    <div>
      <header className="app-header">
        <div className="brand"><img className="brand-mark" src={logoAsset.url} alt="AMCS logo"/><div><div className="brand-name">AMCS</div><div className="brand-subtitle">Analytical Method Circularity Score</div></div></div>
      </header>
      <main className="workspace">
        <div className="page-top"><div><p className="amcs-description"><span>AMCS evaluates analytical methods across the 12 goals of circular analytical chemistry.</span><span>Goal scores and stakeholder priorities define its circularity score and pictogram.</span></p></div><div className="top-actions"><Button variant="outline" onClick={reset}><RotateCcw/>New assessment</Button><Button variant="outline" disabled={!result} onClick={exportReport}><FileText/>Export report</Button></div></div>
        <section className="metadata" aria-label="Method details">
          <label><span className="field-label">Analytical method</span><input className="field" value={method} onChange={e => setMethod(e.target.value)} placeholder="Enter method name"/></label>
          <label><span className="field-label">Evaluator</span><input className="field" value={evaluator} onChange={e => setEvaluator(e.target.value)} placeholder="Name or laboratory"/></label>
          <label><span className="field-label">Stakeholder profile</span><select className="field" value={profile} onChange={e => setProfile(e.target.value as Profile)}>{Object.entries(profiles).map(([id,p]) => <option key={id} value={id}>{p.label}</option>)}</select></label>
        </section>
        <section className="ai-panel" aria-label="AI-assisted scoring">
          <div className="ai-panel-head"><div><div className="eyebrow">AI-assisted scoring</div><p className="ai-panel-sub">Upload the method document for evidence-based score suggestions. Missing or ambiguous evidence remains unscored for evaluator review.</p></div><Button onClick={suggestWithAi} disabled={aiBusy || aiReading || !aiDocText}>{aiBusy ? <Loader2 className="animate-spin"/> : <Sparkles/>}{aiBusy ? 'Assessing…' : 'Suggest scores with AI'}</Button></div>
          <div className="ai-panel-body">
            <div className="ai-upload">
              <input ref={fileRef} type="file" accept=".pdf,.docx,.txt,.md" className="sr-only" onChange={e => onAiFile(e.target.files?.[0])}/>
               <Button variant="outline" disabled={aiBusy || aiReading} onClick={() => fileRef.current?.click()}><Upload/>{aiReading ? 'Reading document…' : aiFileName || 'Upload method (PDF / Word)'}</Button>
              {aiFileName && <span className="ai-file-note">Text extracted — ready to assess.</span>}
            </div>
          </div>
          {aiError && <p className="ai-error" role="alert">{aiError}</p>}
          {aiDone && <p className="ai-done"><Sparkles size={13}/> Document reviewed — {completed} goals scored; {12-completed} need more evidence or evaluator judgment.</p>}
        </section>
        <div className="assessment-grid">
          <aside className="goal-sidebar"><div className="goal-heading"><h2 className="section-label">The 12 goals</h2><span className="text-sm text-muted-foreground">{completed}/12</span></div><div className="progress-track">{scores.map((s,i) => <span key={i} className={s === null ? '' : 'done'}/>)}</div><nav className="goal-nav" aria-label="Assessment goals">{goals.map((g,i) => <Button key={g.title} variant="ghost" className={`goal-nav-item ${active === i ? 'active' : ''}`} onClick={() => { setActive(i); setShowSummary(false); }} aria-current={active === i ? 'step' : undefined} title={g.title}><span className="goal-number">{String(i+1).padStart(2,'0')}</span><span className="goal-name">{g.title}</span><span className={`goal-status ${scores[i] === null ? 'empty' : `score-${scores[i]}`}`}>{scores[i] === null ? '' : scores[i]}</span></Button>)}</nav></aside>
          <section className="goal-form" aria-label="Goal assessment">
            <div className="goal-heading"><span className="eyebrow">Goal {String(active+1).padStart(2,'0')} of 12</span><span className="priority">{weight === 3 ? 'High' : weight === 2 ? 'Moderate' : 'Low'} priority · {weight}×</span>{suggested[active] && <span className="ai-badge"><Sparkles size={11}/> AI suggestion — confirm</span>}</div>
            <div className="goal-title-row"><div className="goal-icon-block"><Icon size={24}/></div><h2>{goal.title}</h2></div><p className="goal-concept">{goal.concept}</p>
            <fieldset><legend className="unit-line">{goal.unit}</legend><div className="score-options">{goal.levels.map((level, s) => <label key={`${active}-${s}`} className={`score-option ${scores[active] === s ? 'selected' : ''}`}><input type="radio" name={`goal-${active}`} aria-label={`Score ${s}: ${scoreLabels[s]}`} checked={scores[active] === s} onChange={() => { setScores(prev => prev.map((v,i) => i === active ? s as Score : v)); setSuggested(prev => prev.map((v,i) => i === active ? false : v)); }}/><span className="score-option-body"><span className="score-option-label"><span>{scoreLabels[s]}</span><span className={`score-chip score-${s}`}>{s} / 3</span></span><span className="score-description">{level}</span></span></label>)}</div></fieldset>
            <div className="evidence"><label><span className="field-label">Measured value / observed practice</span><input className="field" value={values[active]} onChange={e => updateText(e.target.value,setValues)} placeholder="Enter measured value with units"/></label><label><span className="field-label mt-4">Evidence & justification</span><textarea className="field" value={evidence[active]} onChange={e => updateText(e.target.value,setEvidence)} placeholder="Record supporting data, practices, or references"/></label></div>
            <div className="form-footer"><Button variant="ghost" disabled={active === 0} onClick={() => { setActive(active-1); setShowSummary(false); }}><ArrowLeft/>Previous</Button><Button disabled={scores[active] === null} onClick={() => { setSuggested(prev => prev.map((v,i) => i === active ? false : v)); if (active < 11) setActive(active+1); else { setShowSummary(true); setTimeout(() => document.getElementById('assessment-summary')?.scrollIntoView({behavior:'smooth',block:'start'}),50); } }}>{active === 11 ? 'Review assessment' : 'Confirm & continue'}{active === 11 ? <Check/> : <ArrowRight/>}</Button></div>
          </section>
          <aside className="results-panel"><div className="results-heading"><h2 className="section-label">Circularity profile</h2><span className="live-label"><span className="status-dot"/>LIVE ASSESSMENT</span></div><CaciWheel ref={wheelRef} scores={scores} active={active} band={result?.band} percentage={result?.percentage} onGoal={i => {setActive(i);setShowSummary(false);}}/><div className="result-tier" aria-live="polite">{result ? result.tier : 'Assessment in progress'}</div><p className="result-note">{result ? profiles[profile].label : `${12-completed} goals remaining`}</p>
            <div className="legend">{scoreTierNames.map((name,i) => <div className="legend-item" key={name}><span className={`legend-dot score-${i}`}/>{name}</div>)}</div>
            <div className="result-stats"><div><div className="stat-label">S<sub>abs</sub></div><div className="stat-value">{result?.raw ?? "—"} <small>/ 36</small></div></div><div><div className="stat-label">AMCS<sub>raw</sub></div><div className="stat-value">{result ? result.unweighted.toFixed(2) : "—"} <small>%</small></div></div></div>
            <div className={`hazard-note ${scores[4] === 0 ? 'warning' : ''}`}><div className="flex items-center gap-2 font-semibold mb-1">{scores[4] === 0 ? <AlertTriangle size={13}/> : <ShieldCheck size={13}/>}Hazard gate {scores[4] === null ? '· awaiting Goal 5' : result?.hazard ? '· active' : scores[4] === 0 ? '· hazardous classification' : '· clear'}</div>{result?.hazard ? `Goal 5 is 0. Weighted circularity capped from ${result.beforeGate.toFixed(2)}% to 50%.` : 'A Goal 5 score of 0 caps weighted circularity at 50% when the calculated score exceeds 50%.'}</div>
            <Button className="result-download" onClick={exportPng} disabled={!result || pngBusy}>{pngBusy ? <Loader2 className="animate-spin"/> : <Download/>}{pngBusy ? 'Preparing PNG…' : 'Download pictogram (PNG)'}</Button>{pngError && <p className="ai-error" role="alert">{pngError}</p>}
          </aside>
        </div>
        {showSummary && <section className="summary" id="assessment-summary"><h2>Assessment review</h2><p className="subtitle">{method || 'Untitled analytical method'} · {evaluator || 'Evaluator not specified'}</p><div className="summary-list"><div className="summary-row summary-heading"><span>Goal</span><span>Score</span><span>Weight</span></div>{goals.map((g,i) => <div className="summary-row" key={g.title}><span>{i+1}. {g.title}{values[i] && <span className="block text-sm text-muted-foreground mt-1">{values[i]}</span>}{evidence[i] && <span className="block text-sm text-muted-foreground mt-1">{evidence[i]}</span>}</span><span>{scores[i] ?? '—'}/3</span><span>{profiles[profile].weights[i]}×</span></div>)}</div>{!result && <p className="subtitle mt-4">{12-completed} goals still require a score.</p>}{result && <div className="mt-4 flex flex-wrap gap-3"><Button onClick={exportReport}><FileText/>Export report</Button><Button variant="outline" onClick={() => window.print()}>Print assessment</Button></div>}</section>}
        <footer className="page-bottom"><span>AMCS · October 2026</span><span>Overall ring: {overallRingLegend}</span></footer>
        <ReportExport open={reportOpen} onOpenChange={setReportOpen} report={reportSnapshot} getPictogram={getPictogram}/>
      </main>
    </div>
  );
}

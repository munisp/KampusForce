import { Plus, Trash2 } from "lucide-react";
import { MAX_MILESTONES, MILESTONE_TRIGGER_LABEL, MILESTONE_TRIGGERS, MIN_MILESTONES, type MilestoneTrigger } from "@contracts/milestones";
import type { MilestoneDraft } from "./milestoneDraft";


/** The vendor's steps for a product that pays in steps. Each row: name, when it's earned, commission, proof to send. */
export function MilestoneEditor({ value, onChange }: { value: MilestoneDraft[]; onChange: (next: MilestoneDraft[]) => void }) {
  const set = (index: number, patch: Partial<MilestoneDraft>) => onChange(value.map((step, i) => (i === index ? { ...step, ...patch } : step)));
  const unused = MILESTONE_TRIGGERS.find((trigger) => !value.some((step) => step.trigger === trigger));
  const total = value.reduce((sum, step) => sum + (Number(step.amount) || 0), 0);
  return <fieldset className="milestone-editor">
    <legend>Steps</legend>
    <p className="field-hint">The rep records each step for the same customer, with proof, in order. Each step is paid once per customer.</p>
    <ol>
      {value.map((step, index) => <li key={index} className="milestone-row">
        <span className="milestone-number" aria-hidden="true">{index + 1}</span>
        <div className="milestone-fields">
          <label>Step {index + 1} name<input id={`milestone-${index}-name`} value={step.name} onChange={(e) => set(index, { name: e.target.value })} minLength={3} maxLength={80} required placeholder="e.g. Shop signs up" /></label>
          <div className="form-row">
            <label>Earned when<select id={`milestone-${index}-trigger`} value={step.trigger} onChange={(e) => set(index, { trigger: e.target.value as MilestoneTrigger })}>{MILESTONE_TRIGGERS.map((trigger) => <option key={trigger} value={trigger} disabled={trigger !== step.trigger && value.some((other) => other.trigger === trigger)}>{MILESTONE_TRIGGER_LABEL[trigger]}</option>)}</select></label>
            <label>Commission (₦)<input id={`milestone-${index}-amount`} type="number" min="1" step="0.01" value={step.amount} onChange={(e) => set(index, { amount: e.target.value })} required /></label>
          </div>
          <label>Proof the rep sends <span className="optional">optional</span><input id={`milestone-${index}-proof`} value={step.proofHint} onChange={(e) => set(index, { proofHint: e.target.value })} maxLength={200} placeholder="e.g. Screenshot of 2 completed orders" /></label>
        </div>
        {value.length > MIN_MILESTONES && <button type="button" className="icon-button" aria-label={`Remove step ${index + 1}`} onClick={() => onChange(value.filter((_, i) => i !== index))}><Trash2 size={16} /></button>}
      </li>)}
    </ol>
    <div className="milestone-footer">
      {value.length < MAX_MILESTONES && unused && <button type="button" className="button secondary small" onClick={() => onChange([...value, { name: "", trigger: unused, amount: "", proofHint: "" }])}><Plus size={14} />Add a step</button>}
      {total > 0 && <span className="result-count">Up to ₦{total.toLocaleString("en-NG", { maximumFractionDigits: 2 })} per customer</span>}
    </div>
  </fieldset>;
}

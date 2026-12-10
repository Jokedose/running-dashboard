import { CheckCircle2, Compass, Flag, Lock, ShieldAlert } from "lucide-react";
import type { GateStep, GateStepStatus } from "../utils/planVisuals";
import { Panel } from "./Panel";

const STATUS_META: Record<GateStepStatus, { label: string; Icon: typeof CheckCircle2 }> = {
  done: { label: "ผ่านแล้ว", Icon: CheckCircle2 },
  active: { label: "อยู่ตรงนี้", Icon: Compass },
  blocked: { label: "ติดเงื่อนไข", Icon: ShieldAlert },
  locked: { label: "รอปลดล็อก", Icon: Lock },
};

export function GateStepper({
  steps,
  className = "",
}: {
  steps: GateStep[];
  className?: string;
}) {
  const doneCount = steps.filter((s) => s.status === "done").length;

  return (
    <Panel
      title="Progression gates · เส้นทางสู่ 21.1K"
      subtitle="ผ่านทีละด่านเพื่อปลดล็อกระยะ Half Marathon อย่างปลอดภัย"
      className={className}
      action={
        <span className="visual-pill">
          <Flag size={13} />
          {doneCount}/{steps.length} ด่าน
        </span>
      }
    >
      <ol className="gate-stepper" aria-label="Progression gates toward 21.1K">
        {steps.map((step, index) => {
          const { label, Icon } = STATUS_META[step.status];
          const isLast = index === steps.length - 1;
          return (
            <li
              key={step.id}
              className={`gate-step ${step.status}`}
              aria-current={step.status === "active" ? "step" : undefined}
            >
              <div className="gate-step-track" aria-hidden="true">
                <span className="gate-step-node">
                  <Icon size={16} />
                </span>
                {!isLast && <span className="gate-step-connector" />}
              </div>

              <div className="gate-step-card">
                <div className="gate-step-top">
                  <span className="gate-step-index">Gate {index + 1}</span>
                  <span className="gate-step-state">{label}</span>
                </div>
                <strong className="gate-step-title">{step.title}</strong>
                <span className="gate-step-badge">{step.badge}</span>
                <small className="gate-step-detail">{step.detail}</small>
              </div>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}

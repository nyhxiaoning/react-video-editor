import { actionDefaults } from "./portrait-motion.mjs";
export function PortraitActions({ settings, update }) {
  const values = { ...actionDefaults, ...settings };
  return (
    <div className="portrait-actions">
      <div className="portrait-switches">
        {[
          ["blink", "眨眼"],
          ["speak", "对白口型"],
          ["emotion", "对白表情"],
        ].map(([key, label]) => (
          <button
            key={key}
            aria-pressed={values[key]}
            onClick={() => update({ ...values, [key]: !values[key] })}
          >
            {label}
          </button>
        ))}
      </div>
      {[
        ["head", "头部", ["跟随对白", "点头", "摇头", "静止"]],
        ["arms", "手臂", ["挥手", "双臂摆动", "静止"]],
        ["legs", "腿脚", ["踏步", "踢腿", "静止"]],
      ].map(([key, label, items]) => (
        <label key={key}>
          {label}
          <select
            aria-label={label + "动作"}
            value={values[key]}
            onChange={(e) => update({ ...values, [key]: e.target.value })}
          >
            {items.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      ))}
      <label>
        动作幅度{" "}
        <input
          type="range"
          min="0"
          max="100"
          value={values.amount}
          onChange={(e) => update({ ...values, amount: +e.target.value })}
        />
        {values.amount}%
      </label>
    </div>
  );
}

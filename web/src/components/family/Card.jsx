// White card: 20 px radius, 1 px border, soft shadow (spec 3.4). Fades up 12 px
// on first load with a 40 ms stagger (`i`).
export default function Card({ i = 0, className = "", as: Tag = "section", children, ...rest }) {
  return (
    <Tag className={`anim-fade-up rounded-card border border-border bg-surface shadow-card ${className}`} style={{ "--i": i }} {...rest}>
      {children}
    </Tag>
  );
}

export function SectionTitle({ children, id }) {
  return (
    <h2 id={id} className="m-0 font-body text-xl font-semibold leading-7">
      {children}
    </h2>
  );
}

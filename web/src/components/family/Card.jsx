// White card: 20 px radius, 1 px border, soft shadow (spec 3.4). Fades up 12 px
// on first load with a 40 ms stagger (`i`).
export default function Card({ i = 0, className = "", as: Tag = "section", children, ...rest }) {
  return (
    <Tag className={`anim-fade-up rounded-card border border-border bg-surface shadow-card ${className}`} style={{ "--i": i }} {...rest}>
      {children}
    </Tag>
  );
}

// Section heading in the brand display face, with an optional count badge.
export function SectionTitle({ children, id, count }) {
  return (
    <h2 id={id} className="m-0 flex items-center gap-2 font-display text-[22px] font-medium leading-7 tracking-[-0.01em]">
      {children}
      {typeof count === "number" && count > 0 && (
        <span className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-pill bg-accent/30 px-2 font-body text-[13px] font-semibold leading-none">
          {count}
        </span>
      )}
    </h2>
  );
}

// Heading inside a card.
export function CardTitle({ children }) {
  return <h2 className="m-0 font-display text-[19px] font-medium leading-6 tracking-[-0.01em]">{children}</h2>;
}

import { useNavigate } from "react-router-dom";
import Owl from "../../components/Owl.jsx";
import OnbScreen, { useSlide } from "../../components/onb/OnbScreen.jsx";

export default function Welcome() {
  const navigate = useNavigate();
  const anim = useSlide();
  return (
    <OnbScreen anim={anim} cta={{ label: "Get started", onClick: () => navigate("/family/signup") }}>
      <div className="-mt-2 flex flex-col items-start gap-8">
        <div className="flex items-center gap-2">
          <Owl wide={false} label="Orli the owl" className="h-12 w-9" />
          <span className="font-display text-[44px] font-semibold leading-none tracking-[-0.02em]">orlo</span>
        </div>
        <h1 className="m-0 font-body text-[34px] font-semibold leading-[1.15]">It hears what loved ones don&apos;t say.</h1>
        <p className="m-0 text-base leading-6 text-ink-muted">
          A short daily talk with someone you love, in their own language. You see how they are, and what&apos;s changing.
        </p>
        <span className="rounded-pill bg-butter px-3 py-1.5 text-sm font-semibold">Takes 2 minutes</span>
      </div>
    </OnbScreen>
  );
}

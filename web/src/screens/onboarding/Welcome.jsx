import { useNavigate } from "react-router-dom";

export default function Welcome() {
  const navigate = useNavigate();
  return (
    <main className="flex min-h-full justify-center bg-bg">
      <div className="w-full max-w-[430px] p-6 text-center">
        <h1 className="mt-8 text-2xl font-bold text-ink">A daily hello for someone you love</h1>
        <p className="mt-3 text-base leading-6 text-ink">
          Orlo talks with them every day in their own language, reminds them of what matters, and tells you how they are.
        </p>
        <button
          type="button"
          onClick={() => navigate("/family/signup")}
          className="mt-8 inline-flex min-h-[48px] w-full items-center justify-center rounded-button bg-primary px-5 font-semibold text-white hover:bg-primary-pressed focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          Get started
        </button>
      </div>
    </main>
  );
}

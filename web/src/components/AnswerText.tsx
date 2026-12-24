import { stepsOf } from "@/lib/steps";

/** An answer to a help request: numbered steps one under the other, or plain text. */
export function AnswerText({ text }: { text: string }) {
  const steps = stepsOf(text);
  if (!steps.length) return <span className="block whitespace-pre-wrap">{text}</span>;
  return (
    <ol className="space-y-2.5">
      {steps.map((s, i) => (
        <li key={i} className="flex gap-2.5">
          <span aria-hidden className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-[13px] font-bold text-white">{i + 1}</span>
          <span className="flex-1">{s}</span>
        </li>
      ))}
    </ol>
  );
}

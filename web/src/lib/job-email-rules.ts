// When a job's email to the customer goes out, and what it says. Pure, so it can be tested.
import { customerText } from "./estimate-text.ts";
import { formatDay } from "./dates.ts";
import { formatTime, startPassed } from "./schedule.ts";

export type JobNews = "scheduled" | "moved" | "canceled";
export type JobFacts = { customer_id: string | null; day: string; start_time: string | null; status: string; address: string };

/** Who and when: the news an email carries. */
export const newsKey = (j: Pick<JobFacts, "customer_id" | "day" | "start_time">) =>
  `${j.customer_id ?? ""}|${j.day}|${(j.start_time ?? "").slice(0, 5)}`;

/**
 * What the customer should hear now, given the last thing they were told (`toldFor`), or null.
 * Nothing about a day already gone, and never the same news twice.
 */
export function jobNews(job: JobFacts, toldFor: string, now = new Date()): JobNews | null {
  if (!job.customer_id) return null;
  const sameCustomer = toldFor.startsWith(`${job.customer_id}|`);
  if (job.status === "canceled") {
    if (!sameCustomer) return null;
    const [, day, time] = toldFor.split("|");
    return startPassed({ day, start_time: time || null }, now) ? null : "canceled";
  }
  if (job.status !== "scheduled" || startPassed(job, now) || newsKey(job) === toldFor) return null;
  return sameCustomer ? "moved" : "scheduled";
}

/** The customer's words, in their language. A canceled job names the day they were told. */
export function jobEmailWords(news: JobNews, v: { name: string; business: string; lang: "es" | "en"; job: JobFacts; toldFor: string; /** Where they can ask for another day. */ link?: string }): { subject: string; text: string } {
  const words = customerText[v.lang];
  const first = v.name.trim().split(/\s+/)[0] ?? "";
  const [, toldDay, toldTime] = v.toldFor.split("|");
  const day = formatDay(news === "canceled" ? toldDay : v.job.day, v.lang, "long");
  const time = formatTime(news === "canceled" ? toldTime : v.job.start_time, v.lang);
  if (news === "canceled") return { subject: words.jobCanceledSubject(v.business), text: words.jobCanceledMessage(first, v.business, day, time) };
  const say = news === "moved" ? words.jobMovedMessage : words.jobScheduledMessage;
  const subject = news === "moved" ? words.jobMovedSubject : words.jobScheduledSubject;
  return { subject: subject(v.business, day), text: say(first, v.business, day, time, v.job.address, v.link) };
}

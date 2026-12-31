// ============================================================
//  HELP CONTENT: everything the instant help answers may say.
//  An answer is written only from these facts, so:
//   * write only what the app really does today, checked on the screen;
//   * when a screen changes, change its topic here too;
//   * put on-screen words in {curly} dictionary names, so they always
//     match the button the owner sees, in Spanish or English
//     (lib/help-rules.test.ts fails when a name no longer exists);
//   * no promises: no dates, refunds, or features that aren't live.
// ============================================================

import { brand } from "./brand.ts";

/** Screens an answer can offer to open. */
export const HELP_SCREENS = {
  home: "/home",
  new_estimate: "/estimates/new",
  translator: "/translator",
  estimates: "/estimates",
  customers: "/customers",
  new_customer: "/customers/new",
  import: "/import",
  messages: "/messages",
  payments: "/money",
  today: "/today",
  schedule: "/schedule",
  team: "/team",
  hours: "/hours",
  expenses: "/expenses",
  report: "/report",
  paperwork: "/papers",
  settings: "/settings",
  prices: "/settings/prices",
  reminders: "/settings/reminders",
  export: "/settings/export",
  plan: "/plan",
  referrals: "/referrals",
  agreement: "/agreement",
  privacy: "/privacy",
  learn: "/learn",
} as const;

export type HelpScreen = keyof typeof HELP_SCREENS;

export type HelpTopic = { title: string; facts: string[] };

export const HELP_TOPICS: HelpTopic[] = [
  {
    title: "Finding your way around",
    facts: [
      "On a phone, the tabs at the bottom are {tabHome}, {tabEstimate}, {tabSchedule}, {tabCustomers}, {tabMessages} and {tabMoney}. {settings} is the gear at the top. On a laptop, everything is in the menu on the left.",
      "The app's language is changed with the ES / EN switch: at the top on a phone, under the business name on a laptop. It changes only what the owner sees. Each customer still gets their own language.",
      "Expenses, the business report and the QuickBooks export are linked from {tabMoney}. {tabSchedule} has three parts side by side at the top: {crewTabCalendar}, {hoursTitle} and {crewTabTeam}. {settings} has four parts that open with a tap: {yourBusiness} (name, logo, kinds of work and prices), {setCustomers} (automatic reminders and the Monday summary), {setTeam} (team, paperwork, QuickBooks and the agreement) and {setAccount} (plan, referrals, privacy, sign-in, signing out and deleting the account).",
    ],
  },
  {
    title: "Learning to use Cuadrix",
    facts: [
      "The {tutTitle} has six steps, on the real screens, with one pointer at a time that is also said out loud: {tutBusiness}, {firstCustomer}, {tutEstimate}, {tutPaid}, {tutCrew} and {tutSchedule}. Along the way the owner sees and signs the estimate as the customer. {aiSkip} goes on to the next step, and {tutSteps} opens the list.",
      "{learnTitle}, in the {helpButton} button, has short lessons with pictures and voice for every main feature, one tap at a time. They are in five groups. Customers and estimates: adding a customer, an estimate by talking, sending it, change orders, contracts and photos. Talking with customers: messages, the in-person translator and translated calls. Money: getting paid, card payments, receipts and the business report. Jobs and crew: scheduling, adding crew and hours. The business: name and logo, prices, automatic reminders and reviews, and paperwork dates. There is also one for putting Cuadrix on the phone. Offer the lesson when someone asks how to do one of these.",
      "A new owner sees the {tutTitle} on {tabHome}. They practice on themselves, so nothing goes to a real customer. Each step checks itself off. The steps can be done in any order, skipped or done again. The list leaves {tabHome} when it's finished or hidden, and is always in Help under {learnTitle}. A practice customer or estimate can be deleted afterwards.",
      "To put Cuadrix on the phone like an app, open the lesson {installTitle}: it shows what to tap on that phone. On an iPhone, it asks for a sign-in code again the first time it's opened from its new icon. The information is the same.",
    ],
  },
  {
    title: "Signing in",
    facts: [
      "There is no password. The owner gets a code by email or by text and types it in. A code sent by text works for 10 minutes; one sent by email works for one hour. Only the newest code works.",
      "If the email doesn't arrive, look in spam.",
      "An email and a cell number are two separate accounts unless they are joined. To join them, sign in the usual way and add the other one in {settings}, {setAccount}, under {waysIn}.",
      "If the app says a number or email already has its own Cuadrix account, only the Cuadrix team can join the two: pass it to a person.",
    ],
  },
  {
    title: "Making an estimate",
    facts: [
      "Tap {tabEstimate}, then {newEstimate}. Choose the customer first.",
      "By talking: in the box {aiTitle}, tap {aiTalk}, describe the job, tap {aiStop}, then {aiBuild}. Cuadrix fills in the lines. Check every line and price, then tap {save}.",
      "Above {aiTalk} there is a short list of what is good to say for each kind of job. It's fine to skip any of it.",
      "An estimate that isn't finished saves by itself, only on the phone or computer where it was started. It shows as {unfinishedTitle} in {tabHome} and in {tabEstimate}: tap {unfinishedGo} to finish it. It isn't sent to anyone until the owner sends it.",
      "If something came out wrong, say or type the change in the same box and tap {aiBuild} again, or change the line by hand.",
      "By hand: fill in {lineDescription}, {quantity} and {unitPrice}, and use {addLine} for more lines.",
      "{calcOpen} turns measurements into materials with prices, for the owner's trades. {addToEstimate} puts them on the estimate.",
      "A line with no price shows {needPrice}. The estimate needs at least one line with a description and a price.",
      "To write one line for the whole job instead of per foot, tap {wholeLinePrice} on that line.",
      "{extrasTitle} opens the boxes for a discount, sales tax, {validUntil}, {messageToCustomer} and private notes, which never reach the customer. While closed, it shows what is already filled in.",
      "{quickAdd} opens a list of common jobs and the owner's own items: tap one to add its line.",
    ],
  },
  {
    title: "Changing or deleting an estimate",
    facts: [
      "Open the estimate. If the customer hasn't answered, tap {editEstimate}, change it and tap {save}. The customer sees the change at the same link. Send it again to let them know.",
      "If the customer already answered, tap {changeAndResend}. Saving clears their answer, and they approve it again at the same link. An unpaid invoice made from it is removed.",
      "If an invoice for the estimate is paid or being paid, the estimate can't be changed. For extra work, use a change order.",
      "To delete it, use {delete} at the bottom of the estimate. It can't be undone.",
      "When editing an estimate, the box {voiceChangeTitle} lets the owner say the change out loud.",
    ],
  },
  {
    title: "Sending an estimate or invoice",
    facts: [
      "Open the estimate or invoice. {sendByCuadrix} sends it from the Cuadrix WhatsApp number, in the customer's language, and the replies come back to {tabMessages}, translated.",
      "{sendByText} and {sendByEmail} are right below. They open the owner's own messages or email app with the message and the link already written; the owner taps send there, and replies come back to that app.",
      "{shareMore} has {sendByOwnWhatsApp}, {copyLink} and {seeAsCustomer}.",
      "If {sendByEmail} opens the wrong email account, use {copyLink} and paste it in the right one. It copies the greeting and the link together.",
      "The customer needs a phone number for WhatsApp or text. Add it on the customer's page with {edit}.",
      "{seeAsCustomer} shows exactly what the customer sees.",
      "The estimate shows {viewedByCustomer} once the customer opens it.",
      "The customer accepts and signs from their own phone, with no app and no account. While signed in as the business, the owner can't accept or pay for the customer. The exception is an estimate the owner sent to themselves to practice: they can accept and sign that one.",
    ],
  },
  {
    title: "Customers",
    facts: [
      "To add one: {tabCustomers}, then {newCustomer}. The owner can type it, or use {voiceCustomerTitle} and say the name, phone and address.",
      "To change one: open the customer and tap {edit}. The customer's page also has their history, notes, photos and {delete}.",
      "{customerLanguage} decides the language of the estimates, invoices and messages that customer gets.",
      "To bring customers from Jobber, Housecall Pro, QuickBooks, Square, phone contacts or Excel: {tabCustomers}, then {importLink}. It takes CSV, Excel (.xlsx) or contacts (.vcf) files, up to 3,000 rows each. Old .xls files must be saved as .xlsx first.",
    ],
  },
  {
    title: "Messages and translation",
    facts: [
      "In {tabMessages}, pick the customer or tap {newMessage}. The owner writes or taps {chatTalk} in their own language, and the customer gets it in theirs. Replies come back translated.",
      "Tap {chatHearEs} or {chatHearEn} under a message to hear it.",
      "Voice notes and photos the customer sends also arrive there.",
      "If a message says {chatStatusFailed}, check that the number is right and is on WhatsApp. An estimate's page also says if it arrived, and {sentFixNumber} corrects the number.",
      "WhatsApp has a rule: a voice note can go only if the customer wrote in the last 24 hours. Otherwise the message goes as text.",
      "Regular text messages (SMS) go only to customers who asked for them on their estimate or invoice, or who texted first.",
    ],
  },
  {
    title: "Translator at a visit and on calls",
    facts: [
      "At a visit: tap {convTitle} on {tabHome}, under {newEstimate}. It is also inside a {newEstimate}, under the box for talking. Tap {convStart}, put the phone between the two people and talk. It says each side out loud in the other language. {convSummarize} makes the list, and {convUse} starts an estimate with it. The audio isn't kept. Tell the customer that the app is translating.",
      "On the phone: open the customer and tap {callOpen}, then {call1Button}. The owner's own phone rings; answer and press 1. Cuadrix then calls the customer. Speak in short sentences and wait for the translation. Calls aren't recorded.",
      "The owner's cell number must be in {settings}, {yourBusiness}, first, because Cuadrix calls that number.",
      "For a video call, use a second device next to the phone. The steps are on the same screen, under {callTwoTitle}.",
    ],
  },
  {
    title: "Microphone doesn't work",
    facts: [
      "The phone must allow the microphone for Cuadrix. If the app asks, tap Allow.",
      "If it was blocked before: on an iPhone, open the iPhone's Settings, find Safari (or the browser used), then Microphone, and choose Allow. On Android, in Chrome tap the icon to the left of the web address, then Permissions, and turn on Microphone. Then close Cuadrix and open it again.",
      "The app can't use the microphone during a phone call or video call on the same phone.",
      "Everything can also be typed.",
      "If the microphone is allowed and it still doesn't work, that's a problem for a person to look at.",
    ],
  },
  {
    title: "Invoices and deposits",
    facts: [
      "Each estimate shows its steps at the top: {stepSent}, {stepAccepted}, {stepDeposit}, {stepPaid}, {stepScheduled}, and the one thing to do now.",
      "For money up front: open the accepted estimate, choose a percent or an amount, and tap {createDeposit}. Then send it the same way as an estimate. When the job is done, tap {billRest}.",
      "No deposit: tap {createInvoice} on the accepted estimate to bill the whole job at once.",
      "When a job is scheduled, moved or canceled, Cuadrix emails the customer the day and time by itself, in their language, if they have an email saved. The job's page shows when it went out, and has WhatsApp and text buttons with the same message. {tellCustomerEmailAgain} sends it once more, for example after fixing a wrong email address.",
      "That email, and the reminder the morning before if reminders are on, have a Need to Reschedule button. The customer picks a day or says what works better. It is only a request: the owner gets an alert, {tabHome} and the job show it, and nothing moves until the owner taps {reschedPick}. The customer then gets the new day by email. {reschedKeep} clears the request without telling the customer.",
      "{jobScheduleIt} shows on the estimate once the deposit (or the whole job) is paid, online or recorded by the owner. A job without an estimate or a deposit can be added from {scheduleTitle}, {jobNew}.",
      "Some states limit deposits. In California the most is 10% or $1,000, whichever is less.",
      "If the customer paid with cash, a check, Zelle or Venmo: open the invoice, open {markPaidTitle}, choose how they paid and tap {markPaid}. {markUnpaid} takes it back.",
      "An unpaid invoice can be deleted from its page. It can't be undone.",
    ],
  },
  {
    title: "Taking card and bank payments",
    facts: [
      "In {tabMoney}, the business owner taps {connectButton} and fills in the form from Stripe, the payment company. It takes about 10 minutes, once. Only the owner can do it, not office staff.",
      "If {tabMoney} says {connectFinish}, tap {connectFinishButton}: the screen lists what Stripe still needs.",
      "If it says Stripe is checking the details, there is nothing to do but wait. It usually takes a few minutes.",
      "Until it's connected, the customer can't pay from the invoice. The owner can still send invoices and record other payments.",
      "Fees: by card, Stripe takes 2.9% plus 30 cents and Cuadrix 0.5%. By bank, Stripe takes 0.8%, at most $5, and Cuadrix takes nothing. The invoice shows what the owner will get.",
      "A bank payment takes 3 to 5 business days. The invoice says {invStatusProcessing} meanwhile.",
      "The money goes to the owner's own bank through Stripe. {stripeDashboard} in {tabMoney} shows each payout.",
      "A payment that is missing, wrong, charged twice, disputed or needs to be returned: pass it to a person.",
    ],
  },
  {
    title: "Prices, materials and sales tax",
    facts: [
      "The owner's prices are in {settings}, {yourBusiness}, then {pricesLink}. The starting prices are US averages, so change them to what the owner pays and charges. New estimates use them.",
      "On that same screen, {customAddTitle} saves the owner's own items.",
      "On an estimate, sales tax is suggested from the ZIP code in the customer's address. The owner can change it or tap {taxNone} in {extrasTitle}.",
      "Whether a job is taxed depends on the state and the work. Cuadrix doesn't give tax advice: tell them to check with their accountant.",
      "{priceCheckTitle} on an estimate compares its prices with typical ones. Only the owner sees it. Each low price has a button that changes that line to the suggested price and updates the total, with an undo. For any other price, tap {priceCheckFix}.",
      "{shopButton}, on an estimate with materials, makes the list for the store.",
    ],
  },
  {
    title: "Change orders, agreements and signatures",
    facts: [
      "When the work or price changes after the customer accepted: open the estimate and tap {docChangeOrderNew}. The customer approves it with a signature, on their phone or on the owner's.",
      "Signed change orders are added by themselves when the invoice for the job, or for the rest after a deposit, is made. They also show under the estimate in the Estimates list, and count in its total and in {acceptedMonth} once the customer signs. If the invoice was made first, the estimate says the change order isn't on it and what to do.",
      "For the owner's own contract: open the customer and tap {docAgreementNew}. Fill in the parts in [brackets]. Cuadrix doesn't give legal advice.",
      "After the customer signs a change order or an agreement, the owner signs it too. Then both can download the signed PDF.",
      "When a customer signs from their own phone, the owner gets an email right away (if they gave Cuadrix an email), and it shows at the top of {tabHome} until the owner signs. An accepted estimate shows there too, for a week or until it is billed.",
      "Alerts on the phone when a customer signs, declines or pays: {settings}, {setCustomers}, {alertsTitle}. On an iPhone, Cuadrix must first be on the home screen and opened from there. Each phone is turned on by itself.",
      "The owner's own agreement with Cuadrix is in {settings}, {setTeam}, under {agreementLink}. Questions about what it means: pass to a person.",
    ],
  },
  {
    title: "Photos",
    facts: [
      "On an estimate, {photosTitle} takes photos and notes. Each photo has a box, {photoCustomerSees}, that decides if the customer sees it.",
      "On a job in {scheduleTitle}, {jobPhotosTitle} are taken when arriving and finishing. The customer sees the marked ones with their final invoice.",
    ],
  },
  {
    title: "Schedule and jobs",
    facts: [
      "{tabSchedule} opens on the week: each day, its jobs and who is going. {viewMonth} shows the whole month, and tapping a day there shows that day. A yellow mark means no one is assigned yet.",
      "To put a job on the calendar: {tabSchedule}, then {jobNew}, or the + next to a day. Or open an accepted estimate and tap {jobScheduleIt}. Choose the day, the time and who is going.",
      "Open the job to change it with {edit}, tell the crew with {jobNotifyCrew}, or tap {jobStart} and {jobFinish}.",
      "The job page also shows {profitTitle}: the price minus expenses and crew hours. It needs the job price and each person's pay.",
    ],
  },
  {
    title: "Team, hours and pay",
    facts: [
      "To add someone: {tabSchedule}, then {crewTabTeam}, then fill in {teamAdd} and tap {teamAddButton}.",
      "{crewInvite} makes a link. The person opens it and signs in with their own number or email. Workers see only their own jobs, never prices or money. {roleOffice} is for someone who helps run the business.",
      "Each plan covers a number of people with the app. The team screen shows how many are used. Changing the plan is in {myPlan}.",
      "The crew clocks in and out from their phone. {hoursTitle} shows who is working, the week's hours and the pay, and has {hoursExport}.",
      "If someone forgot to clock in, use {hoursAddShift} in {hoursTitle}. The day starts on today: tap it to pick an earlier day. After saving, the week of that day opens.",
      "Set each person's pay, per hour or per day, in {tabSchedule}, {crewTabTeam}.",
      "To take someone off, tap {crewRemove} next to their name in {tabSchedule}, {crewTabTeam}.",
    ],
  },
  {
    title: "Expenses, report and accountant",
    facts: [
      "To save a receipt: {tabMoney}, then {expensesLink}, then {expenseNew}. Tap {receiptSnap}, and Cuadrix reads the store and the total. Check it and save.",
      "{reportTitle} shows what was collected, what is owed, estimates won and where customers come from. It opens from {tabMoney}.",
      "{qbTitle} is in {settings}, {setTeam}, and in {tabMoney}. It downloads customers, invoices, payments and expenses as files for QuickBooks or an accountant. That is also how to download a copy of the data.",
      "Crew pay for the year and 1099 totals are in {settings}, {setTeam}, {papersLink}. Cuadrix doesn't file 1099s.",
    ],
  },
  {
    title: "Paperwork reminders",
    facts: [
      "{settings}, {setTeam}, then {papersLink}, then {paperAddShort}. Put in the license, insurance or permit and its date. Cuadrix warns the owner on WhatsApp 30 days before, 7 days before and when it expires.",
    ],
  },
  {
    title: "Automatic reminders to customers and reviews",
    facts: [
      "They are off until the owner turns them on: {settings}, {setCustomers}, then {remindTitle}.",
      "The owner chooses which go out: unanswered estimates (after 3 days, at most 2), unpaid invoices (after 5 days, at most 3), tomorrow's visit, and a request for a Google review. They go out every morning, in the customer's language.",
      "For reviews, the owner first pastes their Google review link on that same screen.",
      "{todayTitle} lists who to write to today. {todayDone} hides someone for a few days.",
      "{weeklyTitle} can be turned on or off in {settings}, {setCustomers}.",
    ],
  },
  {
    title: "Business name, logo and phone",
    facts: [
      "The business name, the owner's name, the phone and the logo are in {settings}, {yourBusiness}. Tap {save} after changing the text. The logo can be a photo, PNG or JPG.",
      "The kinds of work are in {settings}, {yourBusiness}, under {yourTrades}: tap the box, check off the ones the business does, and tap {save}. They decide which calculators and quick lines show.",
    ],
  },
  {
    title: "Plan and referrals",
    facts: [
      "The plan, its price and what it includes are in {myPlan}, inside {settings}, {setAccount}. {planManage} is there too, for owners with a paid plan. Only the business owner can change the plan.",
      "During the free pilot nothing is charged, and no plan starts unless the owner picks one.",
      "Say where the plan screen is, but don't quote prices, discounts or renewal terms.",
      "To recommend Cuadrix: {settings}, {setAccount}, then {referLink}. That screen explains what the owner earns and shows each friend's status.",
      "A charge the owner doesn't recognize, a refund, a wrong bill or a missing credit: pass to a person.",
    ],
  },
  {
    title: "Privacy and support visits",
    facts: [
      "Each business sees only its own information. The full privacy note is in {settings}, {setAccount}, under {privacyLink}.",
      "The Cuadrix team can open an owner's account to help. It can't see money, bank, plan or personal details, and can't message customers. Every visit is listed in {helpTitle}, under {supportLogTitle}.",
      "Deleting the whole account or a customer's request to have their data erased: pass to a person.",
    ],
  },
  {
    title: "Talking to a person at Cuadrix",
    facts: [
      brand.messagePhoneOn
        ? `An owner who would rather call can leave Lupe a message at ${brand.messagePhone}. The call is in English (press 1) or Spanish (press 2). It is written down and answered by WhatsApp, text or email. Nobody picks up live.`
        : "There is no phone number to call Cuadrix right now.",
      "In {helpButton}, {callbackMenu} sends what the owner needs, the number to call and a good time of day, and a person calls them back. Never say when.",
      "Answers from the team also show in {helpTitle}, under {problemListTitle}. If an answer there didn't solve it, {helpStillNeed} brings in a person.",
    ],
  },
  {
    title: "When a screen looks stuck",
    facts: [
      "Check the internet connection, then close Cuadrix completely and open it again.",
      "If it happens again, it's a problem for a person to look at.",
    ],
  },
];

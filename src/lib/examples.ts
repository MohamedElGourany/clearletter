import type { LetterModel } from "./explain";
import type { Reading } from "./schema";

/**
 * Invented letters from invented senders, each with a stored model answer, so
 * the app can be tried without an API key. Checking, dates and the calendar
 * run live on them. The tax letter's answer contains one wrong amount on
 * purpose, to show what the checker does with it.
 */
interface Example {
  title: string;
  from: string;
  text: string;
  reading: Reading;
}

export const EXAMPLES = {
  tax: {
    title: "Tax reminder",
    from: "French",
    text: `COMMUNE DE VALMONT
Service des impôts
Rue du Moulin 4, 1099 Valmont

Madame Lina Costa
Chemin des Tilleuls 12
1099 Valmont

Valmont, le 14 décembre 2026
Référence : 2025-448-17

SOMMATION – Déclaration d'impôt 2025

Madame,

Sauf erreur de notre part, votre déclaration d'impôt pour la période fiscale 2025 ne nous est pas encore parvenue, malgré notre rappel du 2 novembre 2026.

Nous vous invitons à nous la remettre dans un délai de 30 jours dès réception de la présente. Un émolument de CHF 40.00 est perçu pour cette sommation, payable jusqu'au 31 janvier 2027.

À défaut de réponse dans le délai imparti, vous serez taxée d'office et une amende pouvant atteindre CHF 1'000.00 pourra être prononcée.

Une prolongation de délai peut être demandée par écrit, avec motif, avant l'échéance.

Veuillez agréer, Madame, nos salutations distinguées.

Service des impôts`,
    reading: {
      sender: "Commune de Valmont, Service des impôts",
      subject: "Your 2025 tax return is missing",
      summary:
        "The tax office has not received your tax return for 2025. It already reminded you in November. This is the formal warning before it estimates your tax itself and can fine you.",
      letterDate: { date: "2026-12-14", quote: "Valmont, le 14 décembre 2026" },
      deadlines: [
        {
          title: "Send your 2025 tax return",
          quote: "dans un délai de 30 jours dès réception de la présente",
          date: null,
          period: { amount: 30, unit: "days", from: "receipt" },
          consequence: "The office estimates your tax for you, and can fine you up to CHF 1,000.",
        },
        {
          title: "Pay the reminder fee",
          quote: "payable jusqu'au 31 janvier 2027",
          date: "2027-01-31",
          period: null,
          consequence: null,
        },
      ],
      amounts: [
        { label: "Fee for this warning", amount: 50, currency: "CHF", quote: "Un émolument de CHF 40.00" },
        { label: "Highest possible fine", amount: 1000, currency: "CHF", quote: "une amende pouvant atteindre CHF 1'000.00" },
      ],
      steps: [
        "Collect your papers for 2025: salary certificate, bank statements, insurance costs.",
        "Fill in the tax return and send it to the tax office. Keep proof that you sent it.",
        "If you need more time, ask for an extension in writing and say why, before the deadline.",
        "Pay the reminder fee. Quote the reference 2025-448-17.",
      ],
      terms: [
        { term: "Sommation", meaning: "A formal warning. It comes after a normal reminder." },
        { term: "taxée d'office", meaning: "The office estimates your income and taxes you on its estimate, which is often higher." },
        { term: "émolument", meaning: "A fee an office charges for its work." },
      ],
      cautions: [],
    },
  },
  rent: {
    title: "Rent increase",
    from: "German",
    text: `Seeblick Immobilien AG
Uferweg 21
8999 Neustadt am See

Herr Daniel Osei
Lindenstrasse 8
8999 Neustadt am See

Neustadt am See, 3. Dezember 2026

Mietzinserhöhung Wohnung Nr. 14, Lindenstrasse 8

Sehr geehrter Herr Osei

Aufgrund der im Sommer abgeschlossenen Sanierung der Fassade passen wir Ihren Mietzins auf den nächsten Kündigungstermin an.

Bisheriger Nettomietzins: CHF 1'480.00
Neuer Nettomietzins ab 1. April 2027: CHF 1'565.00

Sie können diese Erhöhung innert 30 Tagen nach Empfang bei der Schlichtungsbehörde als missbräuchlich anfechten.

Falls Sie die Wohnung kündigen möchten, muss Ihre Kündigung bis spätestens 31. Dezember 2026 bei uns eintreffen.

Freundliche Grüsse

Seeblick Immobilien AG`,
    reading: {
      sender: "Seeblick Immobilien AG",
      subject: "Your rent goes up in April",
      summary:
        "Your landlord wants to raise your rent by CHF 85 a month from 1 April 2027, because the front of the building was renovated. You can accept it, object to it or move out.",
      letterDate: { date: "2026-12-03", quote: "Neustadt am See, 3. Dezember 2026" },
      deadlines: [
        {
          title: "Object to the increase, if you disagree",
          quote: "innert 30 Tagen nach Empfang bei der Schlichtungsbehörde als missbräuchlich anfechten",
          date: null,
          period: { amount: 30, unit: "days", from: "receipt" },
          consequence: null,
        },
        {
          title: "Give notice, if you want to leave instead",
          quote: "bis spätestens 31. Dezember 2026 bei uns eintreffen",
          date: "2026-12-31",
          period: null,
          consequence: null,
        },
      ],
      amounts: [
        { label: "Rent now", amount: 1480, currency: "CHF", quote: "Bisheriger Nettomietzins: CHF 1'480.00" },
        { label: "Rent from 1 April 2027", amount: 1565, currency: "CHF", quote: "Neuer Nettomietzins ab 1. April 2027: CHF 1'565.00" },
      ],
      steps: [
        "Decide whether the increase seems fair. A tenants' association can check it for you.",
        "To object, write to the conciliation authority before the deadline and add a copy of this letter.",
        "To move out, send your notice early. It has to arrive by the deadline, not just be posted.",
        "If you accept, change your standing order from April.",
      ],
      terms: [
        { term: "Nettomietzins", meaning: "Rent without heating and other running costs." },
        { term: "Schlichtungsbehörde", meaning: "A public office that settles disputes between tenants and landlords." },
        { term: "anfechten", meaning: "To object officially." },
      ],
      cautions: [],
    },
  },
  parking: {
    title: "Parking charge",
    from: "English",
    text: `NORTHGATE DISTRICT COUNCIL
Parking Services, PO Box 118, Northgate

Mr Yusuf Demir
41 Station Road
Northgate

Date: 9 December 2026
Notice number: NG 7741 2093

PENALTY CHARGE NOTICE

A vehicle registered to you was parked in Mill Street on 1 December 2026 without a valid permit.

The penalty charge is £70.00. If we receive payment within 14 days of the date of this notice, we will accept a reduced charge of £35.00.

If you believe the charge should not be paid, you may make a formal challenge within 28 days of the date of this notice. Once the 28 days have passed, the charge may rise to £105.00.

You can pay by post or at any council office. We will never ask for payment by gift card or by text message.

Parking Services`,
    reading: {
      sender: "Northgate District Council, Parking Services",
      subject: "Parking charge from 1 December",
      summary:
        "The council says your car was parked in Mill Street on 1 December without a permit. You can pay half the charge if you pay quickly, or challenge it if you think it is wrong.",
      letterDate: { date: "2026-12-09", quote: "Date: 9 December 2026" },
      deadlines: [
        {
          title: "Pay the reduced charge of £35",
          quote: "payment within 14 days of the date of this notice",
          date: null,
          period: { amount: 14, unit: "days", from: "letter_date" },
          consequence: "The charge goes back to £70.",
        },
        {
          title: "Challenge the charge, or pay it in full",
          quote: "make a formal challenge within 28 days of the date of this notice",
          date: null,
          period: { amount: 28, unit: "days", from: "letter_date" },
          consequence: "The charge may rise to £105.",
        },
      ],
      amounts: [
        { label: "If you pay early", amount: 35, currency: "GBP", quote: "a reduced charge of £35.00" },
        { label: "Normal charge", amount: 70, currency: "GBP", quote: "The penalty charge is £70.00" },
        { label: "If you do nothing", amount: 105, currency: "GBP", quote: "the charge may rise to £105.00" },
      ],
      steps: [
        "Check the date, the street and whether you had a permit.",
        "If the charge is right, pay the reduced amount by post or at a council office.",
        "If it is wrong, challenge it in writing and add your proof. Ask the council whether you should wait before paying.",
        "Quote the notice number NG 7741 2093.",
      ],
      terms: [{ term: "formal challenge", meaning: "A written objection that the council has to answer." }],
      cautions: [],
    },
  },
} satisfies Record<string, Example>;

export type ExampleId = keyof typeof EXAMPLES;
export const isExample = (id: unknown): id is ExampleId => typeof id === "string" && Object.hasOwn(EXAMPLES, id);

/** Stands in for the AI model by returning the stored answer. */
export class StoredModel implements LetterModel {
  constructor(private readonly id: ExampleId) {}
  transcribe(): Promise<string> {
    return Promise.reject(new Error("Example letters are already text"));
  }
  read(): Promise<Reading> {
    return Promise.resolve(EXAMPLES[this.id].reading);
  }
}

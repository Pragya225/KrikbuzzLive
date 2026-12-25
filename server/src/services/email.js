// Sends email through Mailjet's HTTPS API (SMTP ports are blocked on Render free).
export async function sendEmail({ to, subject, text }) {
  const { MJ_APIKEY_PUBLIC, MJ_APIKEY_PRIVATE, MAIL_FROM } = process.env;
  if (!MJ_APIKEY_PUBLIC || !MJ_APIKEY_PRIVATE || !MAIL_FROM) {
    throw new Error("Mailjet settings are missing");
  }

  const auth = Buffer.from(`${MJ_APIKEY_PUBLIC}:${MJ_APIKEY_PRIVATE}`).toString(
    "base64",
  );
  const response = await fetch("https://api.mailjet.com/v3.1/send", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      Messages: [
        {
          From: { Email: MAIL_FROM, Name: "Krikbuzz Live" },
          To: [{ Email: to }],
          Subject: subject,
          TextPart: text,
        },
      ],
    }),
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok)
    throw new Error(`Mailjet failed with status ${response.status}`);
}

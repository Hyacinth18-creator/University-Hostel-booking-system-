export interface StkPushResponse {
  MerchantRequestID?: string;
  CheckoutRequestID?: string;
  ResponseCode?: string;
  ResponseDescription?: string;
  CustomerMessage?: string;
}

const REQUEST_TIMEOUT_MS = 10_000;

function getBaseUrl(): string {
  return (process.env.DARAJA_BASE_URL ?? "https://sandbox.safaricom.co.ke").replace(
    /\/+$/,
    "",
  );
}

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not configured.`);
  }
  return value;
}

async function fetchJson(
  url: string,
  init: RequestInit,
): Promise<unknown> {
  const response = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`Daraja request failed with HTTP ${response.status}.`);
  }

  return (await response.json()) as unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function getToken(): Promise<string> {
  const credentials = Buffer.from(
    `${requiredEnv("CONSUMER_KEY")}:${requiredEnv("CONSUMER_SECRET")}`,
  ).toString("base64");
  const response: unknown = await fetchJson(
    `${getBaseUrl()}/oauth/v1/generate?grant_type=client_credentials`,
    {
      headers: { Authorization: `Basic ${credentials}` },
    },
  );

  if (!isRecord(response) || typeof response.access_token !== "string") {
    throw new Error("Daraja returned an invalid access token response.");
  }

  return response.access_token;
}

function getNairobiTimestamp(): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );

  return `${values.year}${values.month}${values.day}${values.hour}${values.minute}${values.second}`;
}

export async function stkPush(
  phone: string,
  amount: number,
  accountRef: string,
): Promise<StkPushResponse> {
  const shortcode = requiredEnv("BUSINESS_SHORTCODE");
  const passkey = requiredEnv("PASSKEY");
  const callbackUrl = requiredEnv("CALLBACK_URL");
  const timestamp = getNairobiTimestamp();
  const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString(
    "base64",
  );
  const token = await getToken();
  const result: unknown = await fetchJson(
    `${getBaseUrl()}/mpesa/stkpush/v1/processrequest`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        BusinessShortCode: shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: "CustomerPayBillOnline",
        Amount: amount,
        PartyA: phone,
        PartyB: shortcode,
        PhoneNumber: phone,
        CallBackURL: callbackUrl,
        AccountReference: accountRef,
        TransactionDesc: "Hostel room booking",
      }),
    },
  );

  if (!isRecord(result)) {
    throw new Error("Daraja returned an invalid STK Push response.");
  }

  return result as StkPushResponse;
}

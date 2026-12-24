import { useEffect, useRef, useState, type ReactNode } from "react";
import { PanelLeft } from "lucide-react";
import { adminOrg, orgs } from "./config";
import {
  authRedirect,
  callbackError,
  client,
  isPasswordCallback,
  type Scope,
} from "./identity";
import Access from "./Access";
import Publisher from "./Publisher";
import { EventsAdmin } from "./Events";
import Trust from "./Trust";
import { WelfareAdmin } from "./Welfare";
import FinanceWorkspace from "./FinanceWorkspace";
import Cashbook from "./Cashbook";
import Hall from "./Hall";
import { Directory } from "./Directory";
export default function Admin({
  path,
  l,
  language,
}: {
  path: string;
  l: number;
  language: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [session, setSession] = useState<{ email: string; id: string } | null>(
    null,
  );
  const [scopes, setScopes] = useState<Scope[] | null>(null);
  const [busy, setBusy] = useState(!!client);
  const [message, setMessage] = useState(
    callbackError === "otp_expired"
      ? l
        ? "இணைப்பு காலாவதியானது. புதிய அழைப்பிற்கு நிர்வாகியை அணுகவும்."
        : "This email link expired or was already used. Request a fresh invitation from your administrator, or use password recovery if you already accepted it."
      : callbackError
        ? l
          ? "மின்னஞ்சல் இணைப்பு செல்லாது."
          : "This email link is invalid. Request a new link."
        : "",
  );
  const [passwordRequired, setPasswordRequired] = useState(false);
  const passwordSaved = useRef(false);
  const [mfaRequested, setMfaRequested] = useState(false);
  const [usingMfa, setUsingMfa] = useState(false);
  const [signInMode, setSignInMode] = useState<
    "link" | "password" | "recovery"
  >("password");
  const [factor, setFactor] = useState<{ id: string; qr?: string }>();
  const failed = l
    ? "சரிபார்ப்பு தோல்வி. மீண்டும் முயலவும்."
    : "Verification failed. Please try again.";
  useEffect(() => {
    if (!client) return;
    const api = client;
    let request = 0;
    let activeUser: string | undefined;
    async function refresh() {
      const current = ++request;
      try {
        const { data, error } = await api.auth.getSession();
        if (error) throw error;
        if (current !== request) return;
        if (!data.session) {
          setSession(null);
          setScopes(null);
          setFactor(undefined);
          setPasswordRequired(false);
          return;
        }
        const user = data.session.user;
        if (activeUser !== user.id) {
          setScopes(null);
          setFactor(undefined);
          activeUser = user.id;
        }
        setSession({ email: user.email ?? "", id: user.id });
        if (
          !passwordSaved.current &&
          (isPasswordCallback(data.session.access_token) ||
            user.app_metadata?.isss_temporary_password === true ||
            sessionStorage.getItem("isss-password-setup") === user.id)
        ) {
          sessionStorage.setItem("isss-password-setup", user.id);
          setPasswordRequired(true);
          setScopes(null);
          return;
        }
        const assurance = await api.auth.mfa.getAuthenticatorAssuranceLevel();
        if (current !== request) return;
        if (assurance.error) throw assurance.error;
        if (assurance.data.currentLevel !== "aal2") {
          setUsingMfa(false);
          const policy = await api.rpc("isss_login_policy");
          if (current !== request) return;
          if (mfaRequested || policy.error || policy.data !== false) {
            setScopes(null);
            const factors = await api.auth.mfa.listFactors();
            if (factors.error) throw factors.error;
            if (current === request && factors.data.totp.length)
              setFactor({ id: factors.data.totp[0].id });
            return;
          }
        } else {
          setUsingMfa(true);
        }
        const result = await api.rpc("isss_context");
        if (result.error) throw result.error;
        if (current === request) {
          setScopes(result.data);
          setMessage("");
        }
      } catch {
        if (current === request) {
          setScopes(null);
          setMessage(failed);
        }
      } finally {
        if (current === request) setBusy(false);
      }
    }
    let refreshTimer: ReturnType<typeof setTimeout>;
    const { data } = api.auth.onAuthStateChange((event, authSession) => {
      if (event === "PASSWORD_RECOVERY" && authSession) {
        sessionStorage.setItem("isss-password-setup", authSession.user.id);
        setPasswordRequired(true);
        setScopes(null);
      }
      if (event === "SIGNED_OUT") {
        setScopes(null);
        setFactor(undefined);
      }
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(refresh, 0);
    });
    const timer = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      request++;
      data.subscription.unsubscribe();
      clearTimeout(refreshTimer);
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [failed, mfaRequested]);
  const home = <a href="/">{l ? "← முகப்பு" : "← Public site"}</a>;
  const out = session && (
    <button
      onClick={async () => {
        setScopes(null);
        await client?.auth.signOut({ scope: "local" });
        location.replace("/admin");
      }}
    >
      {l ? "வெளியேறு" : "Sign out"}
    </button>
  );
  const security = session && scopes && (
    <>
      <button onClick={() => setPasswordRequired(true)}>
        {l ? "கடவுச்சொல்லை மாற்று" : "Change password"}
      </button>
      {!usingMfa && (
        <button
          onClick={() => {
            setScopes(null);
            setMfaRequested(true);
          }}
        >
          {l ? "அங்கீகாரத்தை அமை" : "Set up or verify MFA"}
        </button>
      )}
    </>
  );
  const frame = (body: ReactNode) => (
    <main className="wrap chooser">
      {home}
      {language}
      {out}
      {security}
      <h1>{l ? "நிர்வாகம்" : "Administration"}</h1>
      {body}
      <p role="status">{message}</p>
    </main>
  );
  const org = adminOrg(path);
  if (path != "/admin" && !org)
    return frame(<h2>{l ? "பக்கம் இல்லை" : "Page not found"}</h2>);
  if (!client)
    return frame(
      <p>
        {l
          ? "உள்நுழைவு இன்னும் அமைக்கப்படவில்லை."
          : "Sign-in is not configured for this environment."}
      </p>,
    );
  const api = client;
  if (busy) return frame(<p>…</p>);
  if (passwordRequired && session)
    return frame(
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          const values = new FormData(event.currentTarget);
          const password = String(values.get("password"));
          if (password !== values.get("confirmation")) {
            setMessage(
              l ? "கடவுச்சொற்கள் பொருந்தவில்லை." : "Passwords do not match.",
            );
            return;
          }
          setBusy(true);
          try {
            const { error } = await api.auth.updateUser({ password });
            if (error) throw error;
            passwordSaved.current = true;
            sessionStorage.removeItem("isss-password-setup");
            location.replace(authRedirect());
          } catch {
            setMessage(
              l
                ? "கடவுச்சொல்லைச் சேமிக்க முடியவில்லை."
                : "Could not save your password. Check the password requirements or request a fresh link.",
            );
            setBusy(false);
          }
        }}
      >
        <label>
          {l ? "புதிய கடவுச்சொல்" : "New password"}{" "}
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
          />
        </label>
        <label>
          {l ? "கடவுச்சொல்லை உறுதிப்படுத்தவும்" : "Confirm password"}{" "}
          <input
            name="confirmation"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
          />
        </label>
        <button className="btn">
          {l ? "கடவுச்சொல்லைச் சேமி" : "Save password"}
        </button>
      </form>,
    );
  if (!scopes)
    return frame(
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const values = new FormData(e.currentTarget);
          const value = String(values.get("value")).trim();
          setBusy(true);
          try {
            if (!session) {
              if (signInMode === "recovery") {
                await api.auth.resetPasswordForEmail(value, {
                  redirectTo: authRedirect(),
                });
                setMessage(
                  l
                    ? "மின்னஞ்சலைச் சரிபார்க்கவும்."
                    : "If this account can recover its password, a link will arrive by email.",
                );
                return;
              }
              if (signInMode === "password") {
                const { error } = await api.auth.signInWithPassword({
                  email: value,
                  password: String(values.get("password")),
                });
                if (error) throw error;
                return;
              }
              const { error } = await api.auth.signInWithOtp({
                email: value,
                options: {
                  shouldCreateUser: false,
                  emailRedirectTo: authRedirect(),
                },
              });
              if (error) throw error;
              setMessage(
                l
                  ? "மின்னஞ்சலைச் சரிபார்க்கவும்."
                  : "Check your email for a sign-in link.",
              );
            } else if (!factor) {
              const { data: existing, error: listError } =
                await api.auth.mfa.listFactors();
              if (listError) throw listError;
              for (const pending of existing.all.filter(
                (item) =>
                  item.factor_type === "totp" && item.status === "unverified",
              )) {
                const { error } = await api.auth.mfa.unenroll({
                  factorId: pending.id,
                });
                if (error) throw error;
              }
              const { data, error } = await api.auth.mfa.enroll({
                factorType: "totp",
                issuer: "ISSS",
              });
              if (error) throw error;
              setFactor({ id: data.id, qr: data.totp.qr_code });
            } else {
              const { error } = await api.auth.mfa.challengeAndVerify({
                factorId: factor.id,
                code: value,
              });
              if (error) throw error;
              location.reload();
            }
          } catch {
            setMessage(failed);
          } finally {
            setBusy(false);
          }
        }}
      >
        {session && factor?.qr && (
          <>
            <p>
              {l
                ? "அங்கீகாரச் செயலியில் ஸ்கேன் செய்யவும்"
                : "Scan with your authenticator app"}
            </p>
            <img width="220" src={factor.qr} alt="TOTP QR" />
          </>
        )}
        {!session ? (
          <>
            <label>
              {l ? "மின்னஞ்சல்" : "Email"}{" "}
              <input
                name="value"
                type="email"
                autoComplete="username"
                required
              />
            </label>
            {signInMode === "password" && (
              <label>
                {l ? "கடவுச்சொல்" : "Password"}{" "}
                <input
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                />
              </label>
            )}
          </>
        ) : (
          factor && (
            <label>
              {l ? "சரிபார்ப்புக் குறியீடு" : "Authenticator code"}{" "}
              <input
                name="value"
                inputMode="numeric"
                pattern="[0-9]{6}"
                required
              />
            </label>
          )
        )}
        <button className="btn">
          {!session
            ? signInMode === "recovery"
              ? l
                ? "மீட்பு இணைப்பை அனுப்பு"
                : "Send recovery link"
              : signInMode === "password"
                ? l
                  ? "உள்நுழை"
                  : "Sign in"
                : l
                  ? "இணைப்பை அனுப்பு"
                  : "Send sign-in link"
            : factor
              ? l
                ? "சரிபார்"
                : "Verify"
              : l
                ? "அங்கீகாரத்தை அமை"
                : "Set up authenticator"}
        </button>
        {!session && signInMode !== "password" && (
          <button type="button" onClick={() => setSignInMode("password")}>
            {l ? "கடவுச்சொல் மூலம் உள்நுழை" : "Sign in with password"}
          </button>
        )}
        {!session && signInMode !== "link" && (
          <button type="button" onClick={() => setSignInMode("link")}>
            {l ? "மின்னஞ்சல் மூலம் உள்நுழை" : "Use an email link"}
          </button>
        )}
        {!session && signInMode !== "recovery" && (
          <button type="button" onClick={() => setSignInMode("recovery")}>
            {l ? "கடவுச்சொல் மறந்துவிட்டதா?" : "Forgot password?"}
          </button>
        )}
      </form>,
    );
  const scope = scopes.find((s) => s.org === org);
  if (!scope || !session)
    return frame(
      <>
        {(!scopes.length || org) && <p>{l ? "அணுகல் இல்லை" : "Access denied"}</p>}
        {scopes.map((s) => (
          <a
            className="btn"
            key={s.org}
            href={"/admin/" + s.org + "/dashboard"}
          >
            {orgs[s.org][l]}
          </a>
        ))}
      </>,
    );
  return (
    <div className="admin">
      <aside>
        <button
          aria-label={l ? "வழிசெலுத்தல்" : "Navigation"}
          aria-expanded={!collapsed}
          onClick={() => setCollapsed(!collapsed)}
        >
          <PanelLeft />
        </button>
        {!collapsed && (
          <nav>
            <strong>ISSS</strong>
            <a href="#overview">{l ? "கண்ணோட்டம்" : "Overview"}</a>
            {scope.org === "pap" && scope.rights.includes("finance.view") && (
              <a href="#finance">{l ? "நிதி" : "Finance"}</a>
            )}
            {scope.rights.includes("finance.view") && (
              <a href="#trust-finance">
                {l ? "நிதி அறிக்கைகள்" : "Finance reports"}
              </a>
            )}
            {scope.org === "iss" && scope.rights.includes("content.view") && (
              <a href="#publisher">{l ? "உள்ளடக்கம்" : "Website content"}</a>
            )}
            {scope.people && <a href="#users">{l ? "பயனர்கள்" : "Users"}</a>}
            {scope.org === "iss" && scope.rights.includes("events.view") && (
              <a href="#events">{l ? "நிகழ்வுகள்" : "Events"}</a>
            )}
            {scope.org === "iss" &&
              scope.rights.includes("programmes.view") && (
                <a href="#welfare-operations">
                  {l ? "நலத் திட்டங்கள்" : "Welfare programmes"}
                </a>
              )}
            {scope.org === "iss" &&
              scope.rights.some((right) =>
                /^(members|committee|meetings|documents)\.view$/.test(right),
              ) && (
                <a href="#trust-operations">
                  {l ? "அறக்கட்டளை நிர்வாகம்" : "Trust operations"}
                </a>
              )}
            {home}
          </nav>
        )}
      </aside>
      <main id="overview">
        <div className="bar">
          <select
            aria-label={l ? "நிறுவனம்" : "Organisation"}
            value={scope.org}
            onChange={(e) =>
              location.assign("/admin/" + e.target.value + "/dashboard")
            }
          >
            {scopes.map((s) => (
              <option key={s.org} value={s.org}>
                {orgs[s.org][l]}
              </option>
            ))}
          </select>
          {language}
          <span>{session.email}</span>
          {out}
          {security}
        </div>
        <h1>{orgs[scope.org][l]}</h1>
        {scope.org === "pap" ? (
          scope.rights.some((r) =>
            /^(calendar|bookings|customers)\.|^settings\.manage$/.test(r),
          ) && (
            <Hall
              key={session.id + scope.rights.join()}
              scope={scope}
              l={l}
              self={session.id}
            />
          )
        ) : (
          <Directory org={scope.org} l={l} rights={scope.rights} />
        )}
        {scope.org === "pap" && scope.rights.includes("finance.view") && (
          <Cashbook
            key={"finance:" + session.id + scope.rights.join()}
            scope={scope}
            l={l}
            self={session.id}
          />
        )}
        {scope.rights.includes("finance.view") && (
          <FinanceWorkspace
            key={"ledger:" + session.id + scope.org + scope.rights.join()}
            scope={scope}
            scopes={scopes}
            self={session.id}
            l={l}
          />
        )}
        {scope.org === "iss" && scope.rights.includes("content.view") && (
          <Publisher key={session.id} scope={scope} self={session.id} l={l} />
        )}
        {scope.org === "iss" && scope.rights.includes("events.view") && (
          <EventsAdmin scope={scope} l={l} />
        )}
        {scope.org === "iss" && scope.rights.includes("programmes.view") && (
          <WelfareAdmin
            key={"welfare:" + session.id + scope.rights.join()}
            scope={scope}
            l={l}
          />
        )}
        {scope.org === "iss" &&
          scope.rights.some((right) =>
            /^(members|committee|meetings|documents)\.view$/.test(right),
          ) && (
            <Trust key={session.id + scope.rights.join()} scope={scope} l={l} />
          )}
        <Access
          key={session.id + JSON.stringify(scopes)}
          scopes={scopes}
          current={scope}
          self={session.id}
          l={l}
        />
      </main>
    </div>
  );
}

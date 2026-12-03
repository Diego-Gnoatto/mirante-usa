/**
 * Standalone go-live verification for miranteusa.com.br.
 * Exits 0 only when all 5 DNS, RDAP, and live HTTPS gates are green.
 */

interface CheckResult {
  name: string;
  passed: boolean;
  detail: string;
}

const EXPECTED_NS = ["glen.ns.cloudflare.com", "lilyana.ns.cloudflare.com"];
const EXPECTED_APEX_IP = "216.198.79.1";

function runNslookup(args: string[]): string {
  const proc = Bun.spawnSync(["nslookup", ...args], {
    stdout: "pipe",
    stderr: "pipe",
  });
  const stdout = new TextDecoder().decode(proc.stdout);
  const stderr = new TextDecoder().decode(proc.stderr);
  return `${stdout}\n${stderr}`.trim();
}

async function checkBrTldNameservers(): Promise<CheckResult> {
  const output = runNslookup(["-type=NS", "miranteusa.com.br", "a.dns.br"]).toLowerCase();
  const hasCloudflareNs = EXPECTED_NS.every((ns) => output.includes(ns));
  const hasAutoDns = output.includes("auto.dns.br");
  return {
    name: "1. Authoritative .br TLD (a.dns.br)",
    passed: hasCloudflareNs && !hasAutoDns,
    detail: output.replace(/\s+/g, " ").slice(0, 220),
  };
}

async function checkRdapNameservers(): Promise<CheckResult> {
  try {
    const res = await fetch("https://rdap.registro.br/domain/miranteusa.com.br");
    if (!res.ok) {
      return {
        name: "2. Registro.br RDAP delegation",
        passed: false,
        detail: `HTTP ${res.status}`,
      };
    }
    const data = (await res.json()) as {
      nameservers?: Array<{ ldhName?: string }>;
    };
    const nsList = (data.nameservers ?? [])
      .map((ns) => (ns.ldhName ?? "").toLowerCase().replace(/\.$/, ""))
      .filter(Boolean);
    const hasExpected = EXPECTED_NS.every((ns) => nsList.includes(ns));
    return {
      name: "2. Registro.br RDAP delegation",
      passed: hasExpected,
      detail: `nameservers=[${nsList.join(", ")}]`,
    };
  } catch (err) {
    return {
      name: "2. Registro.br RDAP delegation",
      passed: false,
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

async function checkPublicApexDns(): Promise<CheckResult> {
  const output = runNslookup(["-type=A", "miranteusa.com.br", "1.1.1.1"]);
  const hasExpectedIp = output.includes(EXPECTED_APEX_IP);
  return {
    name: "3. Public DNS A record via 1.1.1.1",
    passed: hasExpectedIp,
    detail: output.replace(/\s+/g, " ").slice(0, 220),
  };
}

async function checkLiveApexHttps(): Promise<CheckResult> {
  try {
    const res = await fetch("https://miranteusa.com.br");
    const body = await res.text();
    const hasBrand = body.includes("MiranteUSA");
    return {
      name: "4. Live HTTPS https://miranteusa.com.br",
      passed: res.status === 200 && hasBrand,
      detail: `status=${res.status}, hasMiranteUSA=${hasBrand}`,
    };
  } catch (err) {
    return {
      name: "4. Live HTTPS https://miranteusa.com.br",
      passed: false,
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

async function checkLiveWwwRedirect(): Promise<CheckResult> {
  try {
    const res = await fetch("https://www.miranteusa.com.br/", { redirect: "manual" });
    const location = res.headers.get("location") ?? "";
    const passed = res.status === 308 && location === "https://miranteusa.com.br/";
    return {
      name: "5. Live HTTPS redirect https://www.miranteusa.com.br/",
      passed,
      detail: `status=${res.status}, location=${location || "(none)"}`,
    };
  } catch (err) {
    return {
      name: "5. Live HTTPS redirect https://www.miranteusa.com.br/",
      passed: false,
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

async function main(): Promise<void> {
  const results = await Promise.all([
    checkBrTldNameservers(),
    checkRdapNameservers(),
    checkPublicApexDns(),
    checkLiveApexHttps(),
    checkLiveWwwRedirect(),
  ]);

  let allPassed = true;
  for (const r of results) {
    const tag = r.passed ? "[PASS]" : "[FAIL]";
    console.log(`${tag} ${r.name} -> ${r.detail}`);
    if (!r.passed) {
      allPassed = false;
    }
  }

  process.exit(allPassed ? 0 : 1);
}

main();

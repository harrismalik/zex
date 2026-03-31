/**
 * IOTA Identity — DID creation, Verifiable Credential issuance, and DID resolution.
 *
 * Uses did:jwk for serverless-compatible, self-contained cryptographic identity.
 * The DID is referenced in IOTA Tangle CRITICAL_ALERT blocks for non-repudiation.
 */

type IdentityModule = typeof import("@iota/identity-wasm/node");

let identityModule: IdentityModule | null = null;

async function getIdentity(): Promise<IdentityModule> {
  if (!identityModule) {
    identityModule = await import("@iota/identity-wasm/node");
  }
  return identityModule;
}

export interface CarrierDid {
  did: string;
  documentJson: Record<string, unknown>;
  fragment: string;
}

export interface SignedCredential {
  jwt: string;
  credentialJson: Record<string, unknown>;
}

export interface ResolvedDid {
  did: string;
  documentJson: Record<string, unknown>;
  methods: Array<{ id: string; type: string }>;
}

// Singleton storage for the carrier identity
const globalForIdentity = globalThis as typeof globalThis & {
  __identityStorage?: {
    storage: InstanceType<IdentityModule["Storage"]>;
    document: InstanceType<IdentityModule["CoreDocument"]> | null;
    carrierDid: string | null;
  };
};

async function getStorage() {
  if (globalForIdentity.__identityStorage) {
    return globalForIdentity.__identityStorage;
  }

  const id = await getIdentity();
  const jwkStore = new id.JwkMemStore();
  const keyIdStore = new id.KeyIdMemStore();
  const storage = new id.Storage(jwkStore, keyIdStore);

  globalForIdentity.__identityStorage = {
    storage,
    document: null,
    carrierDid: null,
  };

  return globalForIdentity.__identityStorage;
}

/**
 * Create a carrier DID with an Ed25519 verification method.
 */
export async function createCarrierDid(): Promise<CarrierDid> {
  const id = await getIdentity();
  const store = await getStorage();

  // Generate key pair for the DID:JWK
  const jwkStore = new id.JwkMemStore();
  const genOutput = await jwkStore.generate(
    id.JwkMemStore.ed25519KeyType(),
    "EdDSA" as Parameters<InstanceType<IdentityModule["JwkMemStore"]>["generate"]>[1]
  );
  const publicJwk = genOutput.jwk().toPublic();
  if (!publicJwk) throw new Error("Failed to derive public JWK");
  const didJwk = id.DIDJwk.fromJwk(publicJwk);
  const didString = didJwk.toString();

  // Create document with the DID:JWK identifier
  const doc = new id.CoreDocument({ id: didString });

  // Generate method (creates key + registers in storage + adds to doc)
  const fragment = await doc.generateMethod(
    store.storage,
    id.JwkMemStore.ed25519KeyType(),
    "EdDSA" as Parameters<InstanceType<IdentityModule["JwkMemStore"]>["generate"]>[1],
    "#key-0",
    id.MethodScope.VerificationMethod()
  );

  store.document = doc;
  store.carrierDid = didString;

  console.log(`[DID] Carrier DID created: ${didString.slice(0, 60)}...`);

  return {
    did: didString,
    documentJson: doc.toJSON() as Record<string, unknown>,
    fragment,
  };
}

/**
 * Issue a Verifiable Credential binding the carrier DID to a shipment.
 */
export async function issueShipmentCredential(
  shipmentId: string,
  thresholds: { maxTempC: number; minTempC: number }
): Promise<SignedCredential> {
  const id = await getIdentity();
  const store = await getStorage();

  if (!store.document || !store.carrierDid) {
    throw new Error("No carrier DID created. Call createCarrierDid() first.");
  }

  const credential = new id.Credential({
    id: `https://zexcargo.io/credentials/${shipmentId}`,
    type: ["VerifiableCredential", "ShipmentAssignment"],
    issuer: store.document.id().toString(),
    credentialSubject: {
      id: store.carrierDid,
      shipmentId,
      startTimestamp: new Date().toISOString(),
      thresholds,
    },
  });

  const jwt = await store.document.createCredentialJwt(
    store.storage,
    "#key-0",
    credential,
    new id.JwsSignatureOptions()
  );

  const jwtString = jwt.toJSON() as string;
  console.log(`[DID] Shipment credential issued for ${shipmentId}`);

  return {
    jwt: jwtString,
    credentialJson: credential.toJSON() as Record<string, unknown>,
  };
}

/**
 * Resolve a DID and return the document with verification methods.
 */
export async function resolveDid(didString: string): Promise<ResolvedDid> {
  const id = await getIdentity();

  if (didString.startsWith("did:jwk:")) {
    // did:jwk is self-describing — the JWK is base64-encoded in the DID itself
    const didJwk = id.DIDJwk.parse(didString);
    const jwk = didJwk.jwk();

    return {
      did: didString,
      documentJson: {
        id: didString,
        verificationMethod: [
          {
            id: `${didString}#key-0`,
            type: "JsonWebKey2020",
            controller: didString,
            publicKeyJwk: jwk.toJSON(),
          },
        ],
      },
      methods: [
        {
          id: `${didString}#key-0`,
          type: "JsonWebKey2020",
        },
      ],
    };
  }

  throw new Error(`Unsupported DID method: ${didString.split(":")[1]}`);
}

/**
 * Get the current carrier DID string, or null if not created yet.
 */
export function getCarrierDid(): string | null {
  return globalForIdentity.__identityStorage?.carrierDid ?? null;
}

/**
 * Verify a credential JWT against its issuer document.
 */
export async function verifyCredential(jwtString: string): Promise<{
  valid: boolean;
  subject: Record<string, unknown> | null;
  error?: string;
}> {
  const id = await getIdentity();
  const store = await getStorage();

  if (!store.document) {
    return { valid: false, subject: null, error: "No issuer document available" };
  }

  try {
    const jwt = new id.Jwt(jwtString);
    const validator = new id.JwtCredentialValidator(new id.EdDSAJwsVerifier());
    const decoded = validator.validate(
      jwt,
      store.document,
      new id.JwtCredentialValidationOptions(),
      id.FailFast.FirstError
    );

    const subject = decoded.credential().credentialSubject() as Record<string, unknown>[];
    return { valid: true, subject: subject[0] ?? null };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return { valid: false, subject: null, error: message };
  }
}

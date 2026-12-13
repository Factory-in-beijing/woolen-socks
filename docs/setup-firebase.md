# Firebase / GCP project setup (staging first, then prod)

What **you** do in the console and what the repo does. Each environment has its own project; treat the first one as
**staging** and create a separate one for real users later.

## 1. You: in the Firebase console

1. Upgrade the project to the **Blaze** plan and set a budget alert.
2. **Authentication** → Sign-in method → enable **Email/Password**. Leave "Email link" and "Phone" off: people type a
   phone number and the app derives the login address (ADR-0004).
3. Authentication → Settings → User actions: if "Enable create (sign-up)" is offered, turn it off (only the server
   creates accounts). On the same page keep **Email enumeration protection** on: a signed-in user then cannot switch
   their login address without confirming it.
4. **Firestore Database** → Create database: Standard edition, id `(default)`, location **europe-west3**
   (permanent), production mode.
5. Project settings → Your apps → add a **Web** app (also used by the mobile app); no Hosting.
6. Send the developer the **project ID** and the `firebaseConfig` block. Both are public values.
   **Never send a service account key or any JSON key file.**

## 2. Infrastructure (Terraform)

Needs the `gcloud` CLI and Terraform on the machine; both sign in with your own Google account.

```bash
gcloud auth login
gcloud auth application-default login
# Terraform needs these two switched on before it can switch on the rest.
gcloud services enable serviceusage.googleapis.com cloudresourcemanager.googleapis.com --project <project-id>
cd infra/terraform
cp terraform.tfvars.example staging.tfvars   # git-ignored; fill in project_id etc.
terraform init
terraform import -var-file=staging.tfvars google_firestore_database.default "(default)"   # created in step 1.4

# The secret first, then its value (never stored in Terraform state or the repository), then everything else.
terraform apply -var-file=staging.tfvars -target=google_secret_manager_secret.otp
openssl rand -hex 32 | tr -d '\n' | gcloud secrets versions add drivenet-otp-secret --data-file=- --project <project-id>
terraform apply -var-file=staging.tfvars
```

For the first apply `api_image` may be any pullable image (for example `us-docker.pkg.dev/cloudrun/container/hello`);
Cloud Build replaces it.

## 3. Rules and indexes (Firebase CLI, only after the rules tests pass)

```bash
pnpm test:integration
pnpm exec firebase login
pnpm exec firebase deploy --only firestore:rules,firestore:indexes --project <project-id>
```

`.firebaserc` points at `demo-drivenet` (the emulator); always pass `--project` for a real project.
`firestore.indexes.json` also holds the TTL policies, so this command is what makes temporary records expire.
If it offers to delete settings that exist in the project but not in the file, answer **no** and check why first.

## 4. Running the API on your machine against staging

In `apps/api/.env` (see `.env.example`, option B) set `GCLOUD_PROJECT`, `JOBS_INLINE=true`, `OTP_SECRET` and the
test numbers, then:

```bash
gcloud auth application-default login
gcloud auth application-default set-quota-project <project-id>   # needed for Authentication calls
pnpm dev:api
```

`JOBS_INLINE` is refused on Cloud Run.

To point the app at staging, copy `apps/mobile-student/.env.example` to `.env` and fill in the `firebaseConfig`
values and the API address (`terraform output api_url`). A build with none of them talks to this computer only.

On a deployed server the test code must be your own six random digits (Terraform refuses `000000`), the list of test
numbers must be empty in production, and `learning_sample_content` must be `false` there.

## 5. CI/CD (Cloud Build)

1. Enable Cloud Build and connect the GitHub repo.
2. PR trigger: `cloudbuild.yaml` (gates → image → staging revision with `--no-traffic`).
3. Release / rollback: `cloudbuild.promote.yaml` (`_TO_TAG` or `_TO_REVISION`).
4. The Cloud Build service account needs `run.admin`, `artifactregistry.writer`, `iam.serviceAccountUser` and
   `logging.logWriter`.
5. **Not yet run** against a real project — verify on the first run. In particular the contract step fetches `main`:
   on a private repository the build may need read access for that. The step fails rather than skipping.

Until this trigger works, **nothing checks a pull request**: run `pnpm gates` and `pnpm test:integration` before
merging.

## 6. Web (App Hosting) and files (Storage), later

Not needed for the mobile theory release. App Hosting → root directory `apps/web`; set `NEXT_PUBLIC_API_BASE_URL` to
`terraform output api_url`. **To verify**: that App Hosting builds this pnpm monorepo.

## 7. Open

- Admin MFA: Identity Platform — confirm against the documentation on first use.
- SMS provider (M7) and BOG (M4): their secrets go to Secret Manager when those arrive.
- **Before a real SMS provider:** code requests are limited per phone number only. Somebody requesting codes for
  many numbers would run up the SMS bill, so a second limit (per caller, or App Check) and a spend alert are needed
  first. The numbers are not defined yet.
- **Before TestFlight / APK builds:** the app's permanent identifiers (iOS bundle id, Android package name), an
  `eas.json` with the staging values, and account deletion (the button in the app deletes nothing yet).

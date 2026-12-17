# Correct Manuel’s email address

## Confirmed account
- Manuel Munoz Serna’s account and profile currently use `au832388@uni.au.dk`.
- His presenting-author entry on abstract #87 uses the same incorrect address.
- `au832399@uni.au.dk` is not currently used by another sign-in account.

## Correction
1. Recheck the account identity and destination-address availability immediately before making changes.
2. Change the existing account’s sign-in email to `au832399@uni.au.dk` through the supported server-side Auth admin API, with administrator authorization. Do not edit authentication rows directly, create a replacement account, change the password, or bypass mailbox verification. If confirmation is required, explain the remaining confirmation step.
3. Update the same account’s profile email and Manuel’s author email on abstract #87. Limit each update to the confirmed account or author entry and its expected old address. Keep the account identifier, roles, abstract ownership, presenter status, decision and publication consent unchanged.
4. Verify the sign-in email, profile and author entry agree, and check that abstract #87 still belongs to the same account. If verification remains pending, report that rather than claiming completion.

## Scope
- One-off correction only; no new account-management screen.
- Use `au832399@uni.au.dk`, not the separate address in Manuel’s signature.
- Do not resend decisions, reset credentials or change any other authors’ details.
- Report the outcome and any required email-confirmation step. An actual sign-in test remains Manuel’s responsibility; no password is requested.

## Technical details
- Account ID: `577f1519-b60a-4919-820b-a173908301a4`.
- Author entry ID: `613b6df3-efe2-4e35-b15a-7f7c24ae5ab6`.
- Use an administrator-authorized server-side operation with a private Auth admin client for the sign-in change; never expose credentials to the browser or chat.
- Use guarded updates for `public.profiles` and `public.abstract_authors`. If a step fails, report the partial state and resolve it before reporting completion.

# Team handoff for the UAS release

## Dashboard

Build the React frontend included in this repo. The same-origin `/api` base assumes the lab dashboard reverse proxy described in the installation manual.

```powershell
Set-Location lab/Implementation/recovered-theses/frontend-candidate
npm ci
$env:REACT_APP_BASE_URL = '/api'
npm run build
```

Use a separate frontend release directory and retain the previous release for rollback. In the operator dashboard, check Overview, Packet Broker, Policy Server, Blocklist, CSV imports, and Enforcement after signing in. The device charts use the existing telemetry interfaces. When the backend has no history for the selected time window, collect ordinary traffic on the correct segment and check that fresh data reaches the charts.

For an existing Windows-managed lab with Python, Paramiko, a trusted Management VM SSH host key, and the reference nginx site already configured, run `python scripts/publish-dashboard-style.py MANAGEMENT_VM_IP` from the repository root after building. The publisher checks the existing API, switches only the frontend directory, verifies the new routes, and restores the previous nginx config if a check fails. It requires the existing `netpro` SSH account and sudo access on the Management VM.

## Direct bridge lab

Follow the [direct bridge profile](direct-bridge-lab.md). On the reference .247 path, Client and Caddy share the VMware LAN segment and the Policy Server monitor sees traffic in both directions. The older .80 path still traverses the Virtual TAP VM. [The comparative evidence](../evidence/direct-path-comparison.json) distinguishes the two paths. Earlier blocking evidence applies to the topology on which it was recorded. The current .247 evidence establishes forwarding and passive observation.

## UAS deliverables

| Deliverable | Current status | Acceptance step |
| --- | --- | --- |
| Installation manual | Base rebuild and direct bridge profile available | Have a teammate complete a clean install on a second host using the manual alone |
| User manual | Operator guide, CSV workflow and feature controls available | Update UI screenshots and have a teammate follow the dashboard walkthrough |
| Sales information and product knowledge | Demo material available | Prepare a concise product sheet and publish through the authorized PT account |
| Private client deployment repository | Local source and lab evidence prepared | Publish to an approved private remote and confirm client clone and build access |
| Feature demo video | Promo and dashboard recording available | Approve the final export and ensure that simulated enforcement and measured lab results are labeled separately |

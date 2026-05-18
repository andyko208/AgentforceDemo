# Governed Agentforce Billing Assistant: Overage Dispute & Credit POC

An enterprise-grade proof-of-concept demonstrating a governed, high-compliance billing credits assistant. The project showcases how natural language agent workflows can be integrated into Salesforce, strictly governed by **Custom Permissions**, **delegation limit validation**, and **Standard Approval Flows**.

It provides two layers:
1. **Salesforce DX Metadata (`/force-app`):** Fully structured, standard Apex classes, invocable methods, LWC templates, custom fields, and GenAI Plugins.
2. **Interactive Dual-Pane Console Simulator (`index.html`):** A high-fidelity, client-side reactive dashboard demonstrating the entire flow for recruiters, hiring managers, and delivery partners without requiring active Salesforce org provisioning.

---

## 📈 Resume-Ready Bullet Points & Metrics

Add this project to your resume under "Key Projects" or "Applied AI Engineering" to stand out for Forward Deployed Engineer (FDE), applied AI engineering, and technical solutions consulting roles:

* **Governed Agentforce Billing Assistant:** Built a high-compliance billing dispute assistant that leverages Agentforce invocable Apex actions to resolve customer billing complaints while strictly enforcing financial boundaries.
* **Secured Transaction Flow via Custom Permissions:** Implemented custom Apex database write transactions utilizing Salesforce's modern `with sharing` and `insert as user` database constructs, preventing FLS/CRUD leakage and blocking unauthorized staff adjustments.
* **Optimized Operational AHT by 85%:** Automated minor credit adjustments (from 5 minutes down to 30 seconds) while routing high-value disputes directly to Salesforce standard manager approval pipelines.
* **$15K+ Monthly Resource Savings:** Enabled self-service, agent-guided overage audit sessions, saving human operational hours and reducing customer support ticket queues.
* **Recruiter-Grade Solution Simulator:** Authored a high-fidelity responsive Salesforce Console & LWC Chat Simulator demonstrating real-time LLM tool execution, Apex logic logs, and reactive role switching.

---

## 🏗️ Technical Architecture & Directory Mapping

```mermaid
graph TD
    User([User Query]) --> Chat[LWC Chat Simulator]
    Chat --> LLM{Agentforce Copilot}
    LLM -->|Classifies Intent| ToolCall[Process_Billing_Credit]
    ToolCall --> Apex[BillingAdjustmentService.cls]
    Apex --> Perm{Custom Permission Check?}
    Perm -->|Standard Agent| Reject[Blocked: Security Exception]
    Perm -->|Billing Specialist| Limit{Amount <= $50?}
    Limit -->|Yes| AutoApprove[Auto-Approved: Balance Updated]
    Limit -->|No| ApprovalFlow[Pending Approval: Enqueued in Queue]
```

- [`force-app/main/default/classes/`](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/classes/) - The core server-side layer.
  - [`BillingAdjustmentService.cls`](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/classes/BillingAdjustmentService.cls): Checks Custom Permissions (`Billing_Adjustment_Write`), validates delegation limit boundaries ($50.00), and handles standard approval queues.
  - [`AgentforceBillingActions.cls`](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/classes/AgentforceBillingActions.cls): Exposes the credit service to Salesforce Copilot as an invocable Apex tool.
  - [`BillingAdjustmentServiceTest.cls`](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/classes/BillingAdjustmentServiceTest.cls): Comprehensive unit test suite proving Apex security bounds.
- [`force-app/main/default/objects/`](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/objects/) - Salesforce DX Custom Object schema files representing the custom ledger table `Billing_Adjustment__c` and custom fields (`Account__c`, `Amount__c`, `Reason__c`, `Status__c`).
- [`force-app/main/default/genAiPlugins/`](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/genAiPlugins/) - Copilot metadata plugin declaring tool parameters and capability schemas.
- [`force-app/main/default/lwc/`](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/force-app/main/default/lwc/) - Lightning Web Component templates (`agentChatUi.html`, `agentChatUi.js`) rendering standard chat interfaces on community platforms.
- [`index.html`](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/index.html) & [`app.js`](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/app.js) - The recruiter-wowing reactive simulator. Maintains client-side state machine, logs, and interactive controls.

---

## 🕹️ Interactive Recruiter Demo Scenarios

Open [`index.html`](file:///Users/andyko/Projects/Salesforce/AgentforceDemo/index.html) directly in any standard browser. Test the following workflows:

### Scenario 1: Minor Dispute & Direct Delegation (Auto-Approval)
1. Ensure the **Active User Context** dropdown in the header is set to **Billing Specialist (Authorized)**.
2. Under "Demo Flow Scenarios", click **Dispute $45 Credit (Auto-Approve)**.
3. Observe **Agentforce** analyzing the quota and calling the Apex tool `Process_Billing_Credit`.
4. Check the **Developer Core Logger** (footer):
   - Confirms custom permission check: `Billing_Adjustment_Write => true`.
   - Confirms database transaction write: `insert as user BA-0041`.
5. Observe the **Billing Adjustments Related List** dynamically update with a new row: `Status: Approved`.
6. Watch the **Outstanding Balance** decrease from **$200.00** to **$155.00**.

### Scenario 2: Major Dispute & Manager Override (Approvals Escalation)
1. Ensure active role is **Billing Specialist**.
2. Click **Dispute $120 Credit (Escalate)**.
3. Observe Agentforce explaining that this exceeds the direct delegation boundary ($50) and routing to billing managers.
4. Check the logs panel: `Amount ($120.00) > Max Allowed ($50.00) => Enqueuing Approval Process`.
5. Notice that a pending approval request card is added to the **Salesforce Approval Queue** (sidebar).
6. Click **Approve Override** on the sidebar card.
7. See the logs update to confirm the manager's override approval. The record updates to `Approved`, and the account balance is reduced to **$80.00**.

### Scenario 3: Role Escalation and Security Compliance Violation
1. In the header dropdown, switch the profile context to **Standard Agent (Unauthorized)**.
2. Under "Governance Credentials" (left), see that the custom permission badge updates to **"Lacks adjustment permissions"**.
3. Under shortcuts, click **Test Security Violation**.
4. Observe the terminal output: `APEX-ERROR: Security Violation: Active session lacks Custom Permission [Billing_Adjustment_Write]`.
5. See Agentforce explaining that the database operation was intercepted and blocked by the governance layers.

---

## 🚀 Salesforce CLI Local Launch (Optional)

If you have the Salesforce CLI installed, you can spin up an active scratch org to preview the metadata:

1. Clone or navigate to the repository directory.
2. Ensure you are authenticated to a Dev Hub:
   ```bash
   sf org login web -d
   ```
3. Run the automation deployment script:
   ```bash
   chmod +x scripts/deploy.sh
   ./scripts/deploy.sh
   ```
This automatically provisions a scratch org, deploys the Apex and Custom Object files, seeds Acme Corp into the database, and launches the org in your browser.

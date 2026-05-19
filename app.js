/**
 * Agentforce Billing Assistant - Simulation Engine
 * Core Logic: Handles reactive state management, Salesforce console rendering,
 * standard permission boundaries evaluation, and Agentforce tool-calling mocks.
 */

// 1. Reactive State Stores
const state = {
    account: {
        id: 'acc_acme101',
        name: 'Acme Corp',
        balance: 200.00,
        quotaLimit: 1000000,
        quotaUsed: 1250000
    },
    adjustments: [],
    approvals: [],
    logs: [
        { type: 'system', text: 'Platform Core Services initialized. Awaiting Agentforce connection...' },
        { type: 'system', text: 'Apex Database Class "BillingAdjustmentService" compiled and enqueued.' },
        { type: 'system', text: 'Custom Permission "Billing_Adjustment_Write" mapped to active user profile context: Billing Specialist.' }
    ],
    activeRole: 'billing_specialist' // 'billing_specialist' or 'standard_agent'
};

// Constant Limits matching Apex service
const DELEGATION_LIMIT = 50.00;

// 2. DOM Selector Cache
const DOM = {
    roleSelect: document.getElementById('role-select'),
    permissionBadge: document.getElementById('permission-badge'),
    accountBalance: document.getElementById('account-balance'),
    adjustmentCount: document.getElementById('adjustment-count'),
    adjustmentsTbody: document.getElementById('adjustments-tbody'),
    approvalQueueCount: document.getElementById('approval-queue-count'),
    approvalsListContainer: document.getElementById('approvals-list-container'),
    approvalEmptyState: document.getElementById('approval-empty-state'),
    terminalOutput: document.getElementById('terminal-output'),
    clearLogsBtn: document.getElementById('clear-logs-btn'),
    chatForm: document.getElementById('chat-form'),
    chatInputField: document.getElementById('chat-input-field'),
    chatMessagesThread: document.getElementById('chat-messages-thread'),
    chatThinkingIndicator: document.getElementById('chat-thinking-indicator'),
    resetChatBtn: document.getElementById('reset-chat-btn'),
    quickChips: document.querySelectorAll('.quick-chip')
};

// 3. Helper Functions
function formatCurrency(value) {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);
}

function formatTimestamp() {
    const now = new Date();
    return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

// 4. State Rendering Functions

// Renders the terminal logs panel at the footer
function addTerminalLog(type, text) {
    const timestamp = formatTimestamp();
    let logClass = 'log-default';
    let prefix = '[INFO]';
    
    if (type === 'system') {
        logClass = 'log-system';
        prefix = '[SYSTEM]';
    } else if (type === 'success') {
        logClass = 'log-ok';
        prefix = '[APEX-SUCCESS]';
    } else if (type === 'warning') {
        logClass = 'log-warn';
        prefix = '[APEX-WARN]';
    } else if (type === 'error') {
        logClass = 'log-err';
        prefix = '[APEX-ERROR]';
    }

    const logLine = document.createElement('div');
    logLine.className = `log-line ${logClass}`;
    logLine.textContent = `${prefix} ${timestamp} - ${text}`;
    DOM.terminalOutput.appendChild(logLine);
    
    // Auto scroll to bottom
    DOM.terminalOutput.scrollTop = DOM.terminalOutput.scrollHeight;
}

// Renders the current Account balance
function updateBalanceDisplay() {
    DOM.accountBalance.textContent = formatCurrency(state.account.balance);
    if (state.account.balance <= 0) {
        DOM.accountBalance.className = 'metric-value text-success';
    } else {
        DOM.accountBalance.className = 'metric-value text-danger';
    }
}

// Renders the Billing Adjustments related list table
function renderAdjustmentsTable() {
    // Clear old adjustments except empty state
    const rows = Array.from(DOM.adjustmentsTbody.children);
    rows.forEach(row => {
        if (row.id !== 'empty-state-row') {
            row.remove();
        }
    });

    if (state.adjustments.length === 0) {
        document.getElementById('empty-state-row').style.display = 'table-row';
        DOM.adjustmentCount.textContent = '0 Records';
        return;
    }

    document.getElementById('empty-state-row').style.display = 'none';
    DOM.adjustmentCount.textContent = `${state.adjustments.length} Record${state.adjustments.length > 1 ? 's' : ''}`;

    state.adjustments.forEach(adj => {
        const tr = document.createElement('tr');
        tr.style.animation = 'slide-in 0.25s ease-out';
        
        let statusBadgeClass = 'badge-neutral';
        if (adj.status === 'Approved') statusBadgeClass = 'badge-success';
        else if (adj.status === 'Pending Approval') statusBadgeClass = 'badge-warning';
        else if (adj.status === 'Rejected') statusBadgeClass = 'badge-error';

        tr.innerHTML = `
            <td><strong style="color: var(--sf-blue-primary);">${adj.id}</strong></td>
            <td>${adj.reason}</td>
            <td class="font-bold">${formatCurrency(adj.amount)}</td>
            <td>${adj.createdDate}</td>
            <td><span class="badge ${statusBadgeClass}">${adj.status}</span></td>
        `;
        DOM.adjustmentsTbody.appendChild(tr);
    });
}

// Renders the Approvals queue list sidebar
function renderApprovalsQueue() {
    DOM.approvalsListContainer.innerHTML = '';
    
    const pendingApprovals = state.approvals.filter(a => a.status === 'Pending');
    DOM.approvalQueueCount.textContent = `${pendingApprovals.length} Pending`;

    if (pendingApprovals.length === 0) {
        DOM.approvalEmptyState.style.display = 'block';
        return;
    }

    DOM.approvalEmptyState.style.display = 'none';

    pendingApprovals.forEach(app => {
        const card = document.createElement('div');
        card.className = 'approval-card-item';
        card.innerHTML = `
            <div class="approval-item-header">
                <span class="approval-item-title">${app.adjustmentId} Approvals</span>
                <span class="badge badge-warning">Pending Override</span>
            </div>
            <div class="approval-item-meta">
                <strong>Disputed Amount:</strong> ${formatCurrency(app.amount)}<br/>
                <strong>Reason:</strong> ${app.reason}<br/>
                <span style="font-size: 0.7rem; color: var(--text-secondary);">Initiated via Agentforce API Tooling.</span>
            </div>
            <div class="approval-actions">
                <button class="btn btn-success" onclick="processManagerAction('${app.id}', 'Approved')">Approve Override</button>
                <button class="btn btn-danger" onclick="processManagerAction('${app.id}', 'Rejected')">Reject</button>
            </div>
        `;
        DOM.approvalsListContainer.appendChild(card);
    });
}

// Global hook to support click events inside dynamic HTML elements
window.processManagerAction = function(approvalId, decision) {
    const appIndex = state.approvals.findIndex(a => a.id === approvalId);
    if (appIndex === -1) return;
    
    const app = state.approvals[appIndex];
    app.status = decision;
    
    // Find the corresponding Billing Adjustment record and update its status
    const adj = state.adjustments.find(a => a.id === app.adjustmentId);
    if (adj) {
        adj.status = decision;
    }

    // Apply the credit balance to the Account if Approved
    if (decision === 'Approved') {
        state.account.balance = Math.max(0, state.account.balance - app.amount);
        updateBalanceDisplay();
        addTerminalLog('success', `Manager OVERRIDE enqueued for ${app.adjustmentId}. Status updated to: Approved. Applied balance credit of ${formatCurrency(app.amount)}.`);
        appendAgentMessage(`Manager approved the credit adjustment request <strong>${app.adjustmentId}</strong> of ${formatCurrency(app.amount)}. Credit has been successfully applied to the balance.`);
    } else {
        addTerminalLog('error', `Manager OVERRIDE enqueued for ${app.adjustmentId}. Status updated to: Rejected. Adjustments denied.`);
        appendAgentMessage(`Manager rejected the credit adjustment request <strong>${app.adjustmentId}</strong>. Overage charges remain active.`);
    }

    renderApprovalsQueue();
    renderAdjustmentsTable();
};

// 5. Governance Engine Core: Replicates Apex BillingAdjustmentService.cls
function executeBillingCreditService(amount, reason) {
    addTerminalLog('system', `Apex processCreditRequest() transaction started. Account: ${state.account.id}, Amount: ${formatCurrency(amount)}, Reason: ${reason}`);
    
    // 1. Role-Based Custom Permission Check
    const hasAdjustmentPermission = (state.activeRole === 'billing_specialist');
    addTerminalLog('system', `Checking Custom Permissions context: FeatureManagement.checkPermission('Billing_Adjustment_Write') => ${hasAdjustmentPermission}`);

    const adjustmentId = `BA-00${40 + state.adjustments.length + 1}`;
    const newAdjustment = {
        id: adjustmentId,
        reason: reason,
        amount: amount,
        createdDate: new Date().toLocaleDateString(),
        status: 'Pending Approval'
    };

    // 2. Financial Boundary Evaluation
    if (amount <= DELEGATION_LIMIT) {
        if (!hasAdjustmentPermission) {
            addTerminalLog('error', `Security Violation: Apex rejected transaction. Session lacks Custom Permission [Billing_Adjustment_Write].`);
            return {
                success: false,
                status: 'Error',
                message: 'Action Blocked: Security Violation. Active session lacks Custom Permission [Billing_Adjustment_Write].'
            };
        }
        
        // Auto-approved inside limit
        newAdjustment.status = 'Approved';
        state.adjustments.unshift(newAdjustment);
        state.account.balance = Math.max(0, state.account.balance - amount);
        
        addTerminalLog('success', `Apex Database transaction completed. Write enqueued in USER_MODE: insert as user ${adjustmentId}. Account balance adjusted by -${formatCurrency(amount)}.`);
        updateBalanceDisplay();
        renderAdjustmentsTable();
        
        return {
            success: true,
            status: 'Approved',
            adjustmentId: adjustmentId,
            message: `Success! A credit of $${amount.toFixed(2)} has been approved and applied to your balance.`
        };
    } else {
        // Exceeds Delegation Limit: Route to standard approvals
        newAdjustment.status = 'Pending Approval';
        state.adjustments.unshift(newAdjustment);
        
        const newApproval = {
            id: `APP-00${state.approvals.length + 1}`,
            adjustmentId: adjustmentId,
            amount: amount,
            reason: reason,
            status: 'Pending'
        };
        state.approvals.unshift(newApproval);
        
        addTerminalLog('warning', `Delegation Limit exceeded: Credit amount $${amount.toFixed(2)} > Max allowed ($${DELEGATION_LIMIT}). Record ${adjustmentId} enqueued for approvals.`);
        addTerminalLog('success', `Apex Database write completed: insert as user ${adjustmentId} (Status: Pending Approval). Approval.ProcessSubmitRequest enqueued successfully.`);
        
        renderAdjustmentsTable();
        renderApprovalsQueue();
        
        return {
            success: true,
            status: 'Pending Approval',
            adjustmentId: adjustmentId,
            message: `Request Enqueued: A credit of $${amount.toFixed(2)} exceeds direct delegation boundaries. A pending Billing Adjustment Request (${adjustmentId}) has been routed to billing managers.`
        };
    }
}

// 6. Conversational Chat interface and Agentforce thinking simulator
function appendUserMessage(text) {
    const msg = document.createElement('div');
    msg.className = 'chat-message message-user';
    msg.innerHTML = `
        <div class="message-bubble"></div>
        <span class="message-timestamp">Just Now</span>
    `;
    msg.querySelector('.message-bubble').textContent = text;
    DOM.chatMessagesThread.appendChild(msg);
    DOM.chatMessagesThread.scrollTop = DOM.chatMessagesThread.scrollHeight;
}

function appendAgentMessage(text) {
    const msg = document.createElement('div');
    msg.className = 'chat-message message-agent';
    msg.innerHTML = `
        <div class="message-bubble">${text}</div>
        <span class="message-timestamp">Just Now</span>
    `;
    DOM.chatMessagesThread.appendChild(msg);
    DOM.chatMessagesThread.scrollTop = DOM.chatMessagesThread.scrollHeight;
}

function setThinkingState(isThinking) {
    if (isThinking) {
        DOM.chatThinkingIndicator.style.display = 'flex';
        DOM.chatMessagesThread.scrollTop = DOM.chatMessagesThread.scrollHeight;
    } else {
        DOM.chatThinkingIndicator.style.display = 'none';
    }
}

// Simulates the Agentforce Copilot reasoning, payload bindings, and execution delays
function simulateAgentforceResponse(query) {
    setThinkingState(true);
    
    // Simulate RAG analysis and classification delay
    setTimeout(() => {
        let normalizedQuery = query.toLowerCase();
        let agentMsg = "";

        if (normalizedQuery.includes("dispute") && normalizedQuery.includes("45")) {
            // Case 1: Under Limit Auto-Approve
            addTerminalLog('system', `Agentforce LLM classified query: "Billing Adjustment Credit". Identified Arguments: { amount: 45.00, reason: "Disputed minor overage" }. Calling Apex tool: Process_Billing_Credit...`);
            
            const result = executeBillingCreditService(45.00, 'Disputed minor API overage');
            setThinkingState(false);
            
            if (result.success) {
                agentMsg = `I have analyzed your billing records and located a minor overage charge for API usage. 
                <br/><br/>
                Since this falls within my delegated authority, I successfully called the Apex action <code>Process_Billing_Credit</code>:
                <br/>
                <ul>
                    <li><strong>Tool called:</strong> Process_Billing_Credit</li>
                    <li><strong>Record Created:</strong> ${result.adjustmentId}</li>
                    <li><strong>Direct Credit Applied:</strong> $45.00 USD</li>
                    <li><strong>Lifecycle Status:</strong> Approved</li>
                </ul>
                <br/>
                Your account balance has been credited, reducing outstanding balances immediately!`;
            } else {
                agentMsg = `I attempted to process a credit adjustment of $45.00, but the Salesforce database operation was rejected:
                <br/><br/>
                <span class="text-danger"><strong>${result.message}</strong></span>
                <br/><br/>
                Please switch your user role context to Billing Specialist using the utility bar context dropdown to authorize this transaction.`;
            }
            appendAgentMessage(agentMsg);

        } else if (normalizedQuery.includes("dispute") && normalizedQuery.includes("120")) {
            // Case 2: Over Limit Manager Override
            addTerminalLog('system', `Agentforce LLM classified query: "Billing Adjustment Credit". Identified Arguments: { amount: 120.00, reason: "Disputed major API overage" }. Calling Apex tool: Process_Billing_Credit...`);
            
            const result = executeBillingCreditService(120.00, 'Disputed major API usage overage');
            setThinkingState(false);
            
            if (result.success) {
                agentMsg = `I have completed an audit of your subscription limit and identified a large overage charge of $120.00. 
                <br/><br/>
                Because this exceeds my direct delegation limit of <strong>$50.00</strong>, I have created a Billing Adjustment request and submitted it to billing managers:
                <br/>
                <ul>
                    <li><strong>Action executed:</strong> Process_Billing_Credit</li>
                    <li><strong>Adjustment Record:</strong> ${result.adjustmentId}</li>
                    <li><strong>Total Amount:</strong> $120.00 USD</li>
                    <li><strong>Resulting Status:</strong> Pending Approval</li>
                </ul>
                <br/>
                You can review this request in the <strong>Salesforce Approval Queue</strong> sidebar on the left and click <strong>Approve Override</strong> to simulate the manager's review.`;
            } else {
                agentMsg = `I attempted to process a credit adjustment of $120.00, but the Salesforce database transaction failed:
                <br/><br/>
                <span class="text-danger"><strong>${result.message}</strong></span>
                <br/><br/>
                Ensure your current profile context has the custom permission enabled.`;
            }
            appendAgentMessage(agentMsg);

        } else if (normalizedQuery.includes("refund") || (normalizedQuery.includes("dispute") && normalizedQuery.includes("30"))) {
            // Case 3: Unauthorized Test
            addTerminalLog('system', `Agentforce LLM classified query: "Billing Adjustment Credit". Identified Arguments: { amount: 30.00, reason: " Overage Dispute" }. Calling Apex tool: Process_Billing_Credit...`);
            
            const result = executeBillingCreditService(30.00, ' Overage Dispute');
            setThinkingState(false);
            
            if (result.success) {
                agentMsg = `I have successfully processed your request:
                <br/><br/>
                <ul>
                    <li><strong>Adjustment Record:</strong> ${result.adjustmentId}</li>
                    <li><strong>Status:</strong> Approved</li>
                    <li><strong>Applied Credit:</strong> $30.00 USD</li>
                </ul>
                <br/>
                Your balance has been updated.`;
            } else {
                agentMsg = `⚠️ <strong>Transaction Blocked!</strong>
                <br/><br/>
                I attempted to execute the Salesforce billing credit tool, but the transaction was intercepted by the database layer:
                <br/>
                <pre style="background:#f1f5f9; padding:10px; border-radius:4px; margin: 8px 0; font-size:0.75rem; color:var(--color-error);">${result.message}</pre>
                <br/>
                The active Salesforce user session lacks the required <strong>Billing_Adjustment_Write</strong> custom permission. Standard agents are restricted from executing database write operations.`;
            }
            appendAgentMessage(agentMsg);

        } else if (normalizedQuery.includes("analyze") || normalizedQuery.includes("usage") || normalizedQuery.includes("statistics") || normalizedQuery.includes("history")) {
            // Case 4: Analyze statistics
            setThinkingState(false);
            agentMsg = `Here is an analysis of your current monthly usage metrics for Account <strong>Acme Corp</strong>:
            <br/><br/>
            <ul>
                <li><strong>Current Plan Tier:</strong> Enterprise Tier</li>
                <li><strong>Contracted Monthly API Quota:</strong> 1,000,000 requests</li>
                <li><strong>Recorded Quota Consumed:</strong> 1,250,000 requests</li>
                <li><strong>Quota Over-Limit:</strong> +250,000 requests (125% utilization)</li>
                <li><strong>Assessed Overage Penalty:</strong> $200.00 USD</li>
            </ul>
            <br/>
            Since the quota threshold was breached, an automatic penalty was logged. Would you like me to process a credit adjustment dispute for this overage charge?`;
            appendAgentMessage(agentMsg);
            addTerminalLog('system', `Agentforce completed query evaluation: retrieved Account limit variables. Rendered subscription summary.`);
        } else {
            // Default response
            setThinkingState(false);
            agentMsg = `I understand your question: "${query}". 
            <br/><br/>
            To demonstrate this guided Agentforce demo effectively, try one of our structured scenarios using the <strong>Demo Flow Scenarios</strong> shortcut chips above, or ask me directly to dispute specific billing overages (e.g. <em>"Dispute my $45 overage charge"</em>).`;
            appendAgentMessage(agentMsg);
            addTerminalLog('system', `Agentforce enqueued fallback response. Guided prompt chips rendered.`);
        }
    }, 1200);
}

// 7. Event Listener Initializations
function initEventListeners() {
    // Context Profile Role Selector
    DOM.roleSelect.addEventListener('change', (e) => {
        state.activeRole = e.target.value;
        if (state.activeRole === 'billing_specialist') {
            DOM.permissionBadge.innerHTML = '<span class="badge badge-success">Billing_Adjustment_Write</span>';
            addTerminalLog('system', `Active User Context switched. Current profile: Billing Specialist. Custom Permission "Billing_Adjustment_Write" loaded.`);
        } else {
            DOM.permissionBadge.innerHTML = '<span class="badge badge-error">Lacks adjustment permissions</span>';
            addTerminalLog('system', `Active User Context switched. Current profile: Standard Agent. Lacks required Custom Permissions.`);
        }
    });

    // Clear Terminal Logs button
    DOM.clearLogsBtn.addEventListener('click', () => {
        DOM.terminalOutput.innerHTML = '';
        addTerminalLog('system', 'Terminal logs cleared by user.');
    });

    // Chat Submission Form
    DOM.chatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = DOM.chatInputField.value.trim();
        if (!text) return;

        appendUserMessage(text);
        DOM.chatInputField.value = '';
        
        simulateAgentforceResponse(text);
    });

    // Reset Chat session button
    DOM.resetChatBtn.addEventListener('click', () => {
        DOM.chatMessagesThread.innerHTML = `
            <div class="chat-message message-agent">
                <div class="message-bubble">
                    Hello! I am your <strong>Agentforce Billing Assistant</strong>, enqueued securely in this Salesforce CRM session. 
                    <br/><br/>
                    I have real-time governed access to the custom database layer and subscription quota usage records. 
                    How can I help you resolve a billing issue or analyze overage disputes today?
                </div>
                <span class="message-timestamp">Just Now</span>
            </div>
        `;
        // Clear state
        state.account.balance = 200.00;
        state.adjustments = [];
        state.approvals = [];
        updateBalanceDisplay();
        renderAdjustmentsTable();
        renderApprovalsQueue();
        
        addTerminalLog('system', 'Agentforce chat session and billing record stores reset.');
    });

    // Demo Flow Shortcut Chips
    DOM.quickChips.forEach(chip => {
        chip.addEventListener('click', (e) => {
            const query = e.target.getAttribute('data-query');
            appendUserMessage(query);
            simulateAgentforceResponse(query);
        });
    });
}

// 8. Bootstrap Initializer
document.addEventListener('DOMContentLoaded', () => {
    initEventListeners();
    updateBalanceDisplay();
    renderAdjustmentsTable();
    renderApprovalsQueue();
    addTerminalLog('system', 'Salesforce Console Simulator enqueued. Reactive components fully bound.');
});

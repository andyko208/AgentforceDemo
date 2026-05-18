import { LightningElement, track, api } from 'lwc';

export default class AgentChatUi extends LightningElement {
    @api recordId; // Account record ID if placed on Account record page
    @track messages = [
        { id: '1', sender: 'Agentforce', text: 'Hello! I am your Agentforce Billing Assistant. How can I help you today?', className: 'msg-agent' }
    ];
    @track inputValue = '';

    handleInputChange(event) {
        this.inputValue = event.target.value;
    }

    sendMessage() {
        if (!this.inputValue.trim()) return;
        
        // Push user message
        this.messages.push({
            id: Date.now().toString(),
            sender: 'You',
            text: this.inputValue,
            className: 'msg-user'
        });

        const userQuery = this.inputValue;
        this.inputValue = '';

        // Simulate agent thinking and calling Apex action
        setTimeout(() => {
            this.messages.push({
                id: (Date.now() + 1).toString(),
                sender: 'Agentforce',
                text: 'Analyzing subscription usage and billing history... Calling action Process_Billing_Credit.',
                className: 'msg-agent-thinking'
            });

            // Standard mock response
            setTimeout(() => {
                this.messages.push({
                    id: (Date.now() + 2).toString(),
                    sender: 'Agentforce',
                    text: 'Process_Billing_Credit returned successfully. Enqueued Billing Adjustment BA-0042 for Manager Approval ($120.00 exceeds delegation limit).',
                    className: 'msg-agent'
                });
            }, 1500);
        }, 800);
    }
}

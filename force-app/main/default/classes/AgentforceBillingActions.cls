public with sharing class AgentforceBillingActions {

    public class ActionInput {
        @InvocableVariable(required=true description='Salesforce Account ID of the customer.')
        public Id accountId;
        
        @InvocableVariable(required=true description='Total adjustment amount in USD.')
        public Decimal amount;
        
        @InvocableVariable(required=true description='Short reason detailing the disputed billing item.')
        public String reason;
    }

    public class ActionOutput {
        @InvocableVariable(description='Unique record ID of the created Billing Adjustment.')
        public Id adjustmentId;
        
        @InvocableVariable(description='The resulting status: Approved, Pending Approval, or Error.')
        public String status;
        
        @InvocableVariable(description='Conversational feedback message to return to Agentforce.')
        public String message;
    }

    @InvocableMethod(
        label='Process Billing Credit Adjustment' 
        description='Triggers a billing credit adjustment request. Auto-approves under $50, enqueues approvals over $50.'
    )
    public static List<ActionOutput> requestAdjustment(List<ActionInput> inputs) {
        List<ActionOutput> outputs = new List<ActionOutput>();
        
        for (ActionInput input : inputs) {
            ActionOutput out = new ActionOutput();
            try {
                Billing_Adjustment__c adj = BillingAdjustmentService.processCreditRequest(
                    input.accountId, 
                    input.amount, 
                    input.reason
                );
                
                out.adjustmentId = adj.Id;
                out.status = adj.Status__c;
                
                if (adj.Status__c == 'Approved') {
                    out.message = 'Success! A credit of $' + input.amount + ' has been approved and applied to your balance.';
                } else {
                    out.message = 'Request Enqueued: A credit of $' + input.amount + ' exceeds direct delegation boundaries. A pending Billing Adjustment Request (' + adj.Id + ') has been routed to billing managers.';
                }
            } catch (Exception ex) {
                out.status = 'Error';
                out.message = 'Action Blocked: ' + ex.getMessage();
            }
            outputs.add(out);
        }
        return outputs;
    }
}

import { useConfig } from '../../context/ConfigContext';
import { awsSchema } from '../../schemas/aws/variables';
import { azureSchema } from '../../schemas/azure/variables';
import { gcpSchema } from '../../schemas/gcp/variables';
import type { SchemaVariable } from '../../schemas/types';
import FormField from '../common/FormField';
import ConditionalSection from '../common/ConditionalSection';
import WizardNavigation from './WizardNavigation';

// ─── Helpers ───────────────────────────────────────────────────────────────

/** Look up a variable by name from the schema */
function findVar(vars: SchemaVariable[], name: string): SchemaVariable | undefined {
  return vars.find((v) => v.name === name);
}

/** Render a FormField (optionally wrapped in ConditionalSection) inside a grid-aware div */
function renderField(
  variable: SchemaVariable | undefined,
  getFieldValue: (name: string) => unknown,
  setField: (name: string, value: unknown) => void,
  values: Record<string, unknown>,
) {
  if (!variable) return null;

  const spanClass = variable.ui.width === 'half' ? '' : 'md:col-span-2';

  const field = (
    <FormField
      key={variable.name}
      variable={variable}
      value={getFieldValue(variable.name)}
      onChange={setField}
    />
  );

  const wrapped = variable.ui.visibleWhen ? (
    <ConditionalSection
      key={variable.name}
      conditions={variable.ui.visibleWhen}
      values={values}
    >
      {field}
    </ConditionalSection>
  ) : (
    field
  );

  return (
    <div key={variable.name} className={spanClass}>
      {wrapped}
    </div>
  );
}

// ─── Component ─────────────────────────────────────────────────────────────

export default function Step2_Account() {
  const { state, getFieldValue, setField, completeStep } = useConfig();
  const { provider, deploymentMode } = state;
  // Serverless-only AWS workspaces create no AWS resources, so no AWS account ID is required.
  const isAwsServerless = provider === 'aws' && deploymentMode === 'serverless';

  const schema =
    provider === 'aws'
      ? awsSchema
      : provider === 'azure'
        ? azureSchema
        : provider === 'gcp'
          ? gcpSchema
          : null;

  const vars = schema?.variables ?? [];
  const v = (name: string) => findVar(vars, name);
  const rf = (name: string) =>
    renderField(v(name), getFieldValue, setField, state.values);

  // ── Section card style ─────────────────────────────────────────────────────
  const sectionCard =
    'rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-4';
  const sectionTitle = 'text-base font-semibold text-[var(--color-text)]';

  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-[var(--color-text)] mb-2">
          Account &amp; Identity
        </h2>
        <p className="text-[var(--color-text-secondary)]">
          Configure your cloud account and Databricks credentials.
        </p>
      </div>

      {/* ── Cloud Provider Account ──────────────────────────────────────────── */}
      <div className={sectionCard}>
        <h3 className={sectionTitle}>Cloud Provider Account</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {provider === 'aws' && (
            <>
              {!isAwsServerless && rf('aws_account_id')}
              {rf('region')}
            </>
          )}
          {provider === 'azure' && (
            <>
              {rf('subscription_id')}
              {rf('location')}
            </>
          )}
          {provider === 'gcp' && (
            <>
              {rf('google_project')}
              {rf('google_region')}
            </>
          )}
        </div>
      </div>

      {/* ── Databricks Configuration ───────────────────────────────────────── */}
      <div className={sectionCard}>
        <h3 className={sectionTitle}>Databricks Configuration</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {rf('databricks_account_id')}
          {provider === 'aws' && rf('admin_user')}
          {provider === 'gcp' && (
            <>
              {rf('databricks_google_service_account')}
              {rf('admin_user_email')}
            </>
          )}
        </div>
      </div>

      {/* ── Resource Naming ─────────────────────────────────────────────────── */}
      <div className={sectionCard}>
        <h3 className={sectionTitle}>Resource Naming</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {provider === 'aws' && rf('resource_prefix')}
          {provider === 'aws' && rf('workspace_display_name')}
          {provider === 'azure' && rf('resource_suffix')}
          {provider === 'gcp' && rf('workspace_name')}
        </div>

        {provider === 'aws' && (() => {
          const prefix =
            (getFieldValue('resource_prefix') as string)?.trim() || 'my-prefix';
          const examples = [
            { resource: 'VPC', name: `${prefix}-classic-compute-plane-vpc` },
            { resource: 'Workspace security group', name: `${prefix}-workspace-sg` },
            { resource: 'PrivateLink security group', name: `${prefix}-privatelink-sg` },
            { resource: 'Cross-account IAM role', name: `${prefix}-cross-account` },
            { resource: 'Root S3 bucket', name: `${prefix}-workspace-root-storage` },
            { resource: 'Workspace storage KMS alias', name: `alias/${prefix}-workspace-storage-key` },
            { resource: 'Managed services KMS alias', name: `alias/${prefix}-managed-services-key` },
            { resource: 'Unity Catalog', name: `${prefix}-catalog-<workspace_id>` },
          ];
          return (
            <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-secondary)] p-3">
              <p className="text-xs font-medium text-[var(--color-text)] mb-2">
                How <code>resource_prefix</code> is applied
              </p>
              <p className="text-xs text-[var(--color-text-secondary)] mb-3">
                The SRA Terraform uses your prefix as a stem for every AWS resource it creates.
                Individual resource names cannot be overridden on AWS — pick the prefix carefully.
              </p>
              <ul className="text-xs text-[var(--color-text-secondary)] space-y-1 font-mono">
                {examples.map((e) => (
                  <li key={e.resource}>
                    <span className="text-[var(--color-text-tertiary)]">{e.resource}:</span>{' '}
                    <span className="text-[var(--color-text)]">{e.name}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })()}
      </div>

      {/* ── Service Account & Access (GCP only) ─────────────────────────────── */}
      {provider === 'gcp' && (
        <div className={sectionCard}>
          <h3 className={sectionTitle}>Service Account &amp; Access</h3>
          <p className="text-xs text-[var(--color-text-secondary)] -mt-2">
            Controls workspace admin provisioning, the Databricks account console
            endpoint, and the scope of permissions granted to the Databricks Google
            service account.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {rf('account_console_url')}
            {rf('create_admin_user')}
            {rf('can_create_workspaces')}
          </div>
        </div>
      )}

      {/* ── GovCloud (AWS only, conditional) ────────────────────────────────── */}
      {provider === 'aws' && (
        <ConditionalSection
          conditions={[{ field: 'region', operator: 'eq', value: 'us-gov-west-1' }]}
          values={state.values}
        >
          <div className="rounded-lg border border-[var(--color-warning)]/30 bg-[var(--color-warning)]/5 p-5 space-y-4">
            <h3 className={sectionTitle}>GovCloud Configuration</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {rf('databricks_gov_shard')}
            </div>
          </div>
        </ConditionalSection>
      )}

      <WizardNavigation
        backPath="/configure"
        continuePath="/configure/network"
        onContinue={() => completeStep('account')}
      />
    </div>
  );
}

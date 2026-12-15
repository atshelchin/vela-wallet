/**
 * The describe-a-network form's wire shapes (spec 111 B3, "typed") — the
 * core's `network_admin::{DescribeField, DescribeIssue}` and
 * `describe_form_json()`. The core derives them for its bindings but no
 * generator target lists them, so they are written out here, as the JSON the
 * wasm returns (`networkDescribeForm`, `networkDescribeIssues`).
 */

/** One field of the form, in the form's order. */
export type NetworkDescribeField =
	'chain_id' | 'name' | 'native_symbol' | 'rpc_url' | 'explorer_url';

/** What is wrong with one field, and the corpus key that says it. */
export interface NetworkDescribeIssue {
	field: NetworkDescribeField;
	key: string;
}

/** The form's corpus keys: its title, its body, its button and each label. */
export interface NetworkDescribeForm {
	title_key: string;
	body_key: string;
	submit_key: string;
	labels: { field: NetworkDescribeField; key: string }[];
}

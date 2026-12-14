// The Sub3Router ABI, byte for byte interfaces/abi/Sub3Router.v1.json (the generated, only copy).
import abi from '../../../../interfaces/abi/Sub3Router.v1.json?raw';

export const prerender = true;

export function GET() {
	return new Response(abi, { headers: { 'Content-Type': 'application/json' } });
}

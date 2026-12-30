import type { APIRoute } from 'astro';
import svg from '../assets/brain.svg?raw';
export const GET: APIRoute = () => new Response(svg, { headers: { 'Content-Type': 'image/svg+xml' } });

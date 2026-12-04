import type { APIRoute } from "astro";

export const prerender = false;

export const POST: APIRoute = async ({ redirect }) => {
  return redirect("/", 303);
};

export const GET: APIRoute = async ({ redirect }) => {
  return redirect("/", 303);
};

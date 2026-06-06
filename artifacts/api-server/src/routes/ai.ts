import { Router, type IRouter } from "express";
import { AiTaskBreakdownBody, AiTaskBreakdownResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.post("/ai/task-breakdown", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Unauthorized" }); return; }
  const body = AiTaskBreakdownBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }

  const { description } = body.data;

  const suggestions = generateTaskBreakdown(description);
  res.json(AiTaskBreakdownResponse.parse({ tasks: suggestions }));
});

function generateTaskBreakdown(description: string): Array<{ title: string; description: string; type: string; priority: string }> {
  const lower = description.toLowerCase();
  const tasks: Array<{ title: string; description: string; type: string; priority: string }> = [];

  if (lower.includes("auth") || lower.includes("login") || lower.includes("sign")) {
    tasks.push({ title: "Set up authentication system", description: "Implement user authentication with login, signup, and session management", type: "story", priority: "high" });
    tasks.push({ title: "Create login/signup UI", description: "Build user-facing authentication forms with validation", type: "task", priority: "high" });
    tasks.push({ title: "Implement password reset flow", description: "Email-based password recovery system", type: "task", priority: "medium" });
  }
  if (lower.includes("api") || lower.includes("backend") || lower.includes("server")) {
    tasks.push({ title: "Design API architecture", description: "Define REST API endpoints, request/response schemas, and error handling", type: "story", priority: "high" });
    tasks.push({ title: "Set up database schema", description: "Create database tables, relationships, and indexes", type: "task", priority: "high" });
    tasks.push({ title: "Implement API endpoints", description: "Build all required CRUD endpoints with proper validation", type: "task", priority: "high" });
  }
  if (lower.includes("ui") || lower.includes("frontend") || lower.includes("dashboard") || lower.includes("interface")) {
    tasks.push({ title: "Create UI component library", description: "Build reusable components following design system", type: "story", priority: "medium" });
    tasks.push({ title: "Implement main dashboard", description: "Build the primary dashboard view with key metrics", type: "task", priority: "high" });
    tasks.push({ title: "Mobile responsiveness", description: "Ensure all views work correctly on mobile devices", type: "task", priority: "medium" });
  }
  if (lower.includes("payment") || lower.includes("stripe") || lower.includes("billing") || lower.includes("subscription")) {
    tasks.push({ title: "Integrate payment gateway", description: "Set up Stripe or payment processor with checkout flow", type: "story", priority: "high" });
    tasks.push({ title: "Build subscription management", description: "Plan selection, upgrade/downgrade, and cancellation flows", type: "task", priority: "high" });
    tasks.push({ title: "Implement billing portal", description: "Customer portal for managing payment methods and invoices", type: "task", priority: "medium" });
  }
  if (lower.includes("test") || lower.includes("qa")) {
    tasks.push({ title: "Write unit tests", description: "Test individual functions and components", type: "task", priority: "medium" });
    tasks.push({ title: "Integration testing", description: "Test component interactions and API integrations", type: "task", priority: "medium" });
  }
  if (lower.includes("deploy") || lower.includes("production") || lower.includes("release")) {
    tasks.push({ title: "Set up CI/CD pipeline", description: "Automated testing and deployment workflow", type: "task", priority: "medium" });
    tasks.push({ title: "Configure production environment", description: "Environment variables, secrets, and infrastructure", type: "task", priority: "high" });
    tasks.push({ title: "Performance optimization", description: "Bundle size, caching, and load time improvements", type: "task", priority: "medium" });
  }

  if (tasks.length === 0) {
    const words = description.split(/\s+/).filter(w => w.length > 3);
    tasks.push({ title: `Research and plan: ${description.slice(0, 50)}`, description: "Initial research, requirements gathering, and technical planning", type: "story", priority: "high" });
    tasks.push({ title: "Design system architecture", description: "Define technical approach, data models, and component structure", type: "task", priority: "high" });
    tasks.push({ title: "Implement core functionality", description: `Build the primary features for: ${description.slice(0, 80)}`, type: "task", priority: "high" });
    tasks.push({ title: "Testing and QA", description: "Write tests and perform quality assurance checks", type: "task", priority: "medium" });
    tasks.push({ title: "Documentation and deployment", description: "Write technical documentation and deploy to production", type: "task", priority: "low" });
  }

  return tasks;
}

export default router;

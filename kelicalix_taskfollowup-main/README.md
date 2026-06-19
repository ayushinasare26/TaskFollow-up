# TaskFlow - Multi-Tenant Task Management SaaS

A modern, feature-rich task management platform built for teams and organizations. TaskFlow enables organizations to manage tasks, collaborate with team members, and track progress across multiple workspaces.

## ✨ Features

### 🏢 Multi-Tenancy
- **Organization Management** - Each organization has isolated data
- **Member Invitations** - Invite team members via email
- **Role-Based Access Control** - Owner, Admin, Manager, Member roles
- **Domain Allowlisting** - Control who can join your organization

### 📋 Task Management
- **Kanban Board** - Drag-and-drop task organization
- **Task Details** - Rich descriptions, dates, priorities, progress tracking
- **Subtasks** - Break down complex tasks
- **File Attachments** - Upload and share files (images, PDFs, docs)
- **Team Hierarchy** - Assign incharges, sub-incharges, and members

### 🗂️ Workspaces
- **Multiple Workspaces** - Organize tasks by project or department
- **Workspace Analytics** - Track progress and completion rates
- **Custom Colors** - Visual organization

### 💳 Subscription Plans
- **Free Tier** - 5 seats, 3 workspaces, 100MB storage
- **Pro Tier** - Unlimited seats, workspaces, 10GB storage
- **Stripe Integration** - Secure payment processing

### 🎨 Modern UI/UX
- **Dark Mode** - Built-in theme support
- **Responsive Design** - Works on desktop, tablet, and mobile
- **Real-time Updates** - Instant synchronization
- **Toast Notifications** - User-friendly feedback

## 🚀 Tech Stack

- **Framework:** Next.js 14 (App Router)
- **Database:** Supabase (PostgreSQL)
- **Authentication:** Supabase Auth
- **Storage:** Supabase Storage
- **Payments:** Stripe
- **UI Components:** shadcn/ui + Radix UI
- **Styling:** Tailwind CSS
- **Icons:** Lucide React
- **Drag & Drop:** dnd-kit

## 📦 Installation

```bash
# Clone the repository
git clone <your-repo-url>
cd taskfollowup_beta_release

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env.local
# Edit .env.local with your Supabase and Stripe credentials

# Run database migrations
# Execute SQL scripts in scripts/ folder in Supabase SQL Editor

# Start development server
npm run dev
```

Visit `http://localhost:3000` to see the app.

## 🗄️ Database Schema

### Core Tables
- `user_profiles` - User information
- `orgs` - Organizations
- `org_members` - Organization membership
- `org_invitations` - Pending invitations
- `org_domains` - Allowed email domains
- `org_settings` - Organization preferences
- `org_limits` - Plan limits
- `org_usage` - Usage tracking
- `workspaces` - Project workspaces
- `tasks` - Task items
- `task_assignees` - Task assignments
- `task_attachments` - File attachments

## 🔐 Security

- **Row Level Security (RLS)** - All tables protected with RLS policies
- **Organization Isolation** - Data is completely isolated between orgs
- **Secure File Storage** - Signed URLs with expiration
- **Role-Based Permissions** - Granular access control
- **Email Domain Validation** - Control organization membership

## 📱 Pages

- `/` - Landing page
- `/pricing` - Pricing plans
- `/signup` - Multi-step signup with org creation
- `/login` - User authentication
- `/home` - Personal task dashboard
- `/workspace/[id]` - Workspace detail view
- `/admin/members` - Member management
- `/calendar` - Calendar view
- `/inbox` - Notifications
- `/settings` - User settings
- `/profile` - User profile

## 🎯 User Roles

### Organization Level
- **Owner** - Full control, cannot be removed
- **Admin** - Manage members, settings, billing
- **Manager** - Create workspaces, manage tasks
- **Member** - View and complete assigned tasks

### Workspace Level
- **Incharge** - Lead the workspace
- **Sub-incharge** - Assist workspace lead
- **Member** - Contribute to tasks

## 🔄 Workflow

1. **Sign Up** → Create account and organization
2. **Choose Plan** → Select Free or Pro tier
3. **Invite Members** → Add team via email
4. **Create Workspaces** → Organize by project
5. **Manage Tasks** → Create, assign, track progress
6. **Collaborate** → Comments, attachments, updates

## 📊 Analytics

- Task completion rates
- Workspace progress tracking
- Member activity monitoring
- Storage usage tracking

## 🛠️ Development

```bash
# Run development server
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Run linting
npm run lint
```

## 📝 Environment Variables

See `.env.example` for required environment variables:

- `NEXT_PUBLIC_SUPABASE_URL` - Your Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Supabase anonymous key
- `SUPABASE_SERVICE_ROLE_KEY` - Supabase service role key
- `STRIPE_SECRET_KEY` - Stripe secret key (optional)
- `STRIPE_PRO_PRICE_ID` - Stripe price ID for Pro plan (optional)
- `STRIPE_WEBHOOK_SECRET` - Stripe webhook secret (optional)
- `NEXT_PUBLIC_APP_URL` - Your app URL

## 🚢 Deployment

See [DEPLOYMENT.md](./DEPLOYMENT.md) for detailed deployment instructions.

Quick deploy to Vercel:

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=<your-repo-url>)

## 📄 License

This project is proprietary software. All rights reserved.

## 🤝 Contributing

This is a private project. For inquiries, please contact the project owner.

## 📧 Support

For support or questions, please contact: [your-email@example.com]

---

Built with ❤️ using Next.js and Supabase

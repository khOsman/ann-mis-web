import {
  LayoutDashboard,
  UsersRound,
  FileText,
  GraduationCap,
  Rocket,
  BarChart3,
  Settings,
  PlusCircle,
  List,
  Users,
  Trophy,
  Database,
  ClipboardCheck,
} from "lucide-react";
import { ROUTES } from "./routes";

export const ADMIN_MENU_ITEMS = [
  {
    label: "Dashboard",
    path: ROUTES.admin,
    icon: LayoutDashboard,
    permission: "dashboard",
  },

  {
    label: "Cohorts",
    path: ROUTES.cohorts,
    icon: UsersRound,
    permission: "cohorts",
    children: [
      {
        label: "Create Cohort",
        path: ROUTES.createCohort,
        icon: PlusCircle,
        permission: "cohortRequest",
      },
      {
        label: "All Cohorts",
        path: ROUTES.cohorts,
        icon: List,
        permission: "cohorts",
      },
    ],
  },

  {
    label: "Approvals",
    path: ROUTES.cohortApprovals,
    icon: ClipboardCheck,
    permission: "cohortApproval",
    badge: "pendingCohortApprovals",
  },

  {
    label: "Forms",
    path: ROUTES.forms,
    icon: FileText,
    permission: "forms",
    children: [
      {
        label: "Create Form",
        path: ROUTES.createForm,
        icon: PlusCircle,
        permission: "forms",
      },
      {
        label: "All Forms",
        path: ROUTES.forms,
        icon: List,
        permission: "forms",
      },
    ],
  },

  {
  label: "Participants",
  path: ROUTES.participants,
  icon: GraduationCap,
  permission: "participants",
    children: [
    {
      label: "All Participants",
      path: ROUTES.participants,
      icon: List,
      permission: "participants",
    },
    {
      label: "Selection",
      path: ROUTES.selectionFGDs,
      icon: List,
      permission: "selection",
        children: [
          {
            label: "All FGDs",
            path: ROUTES.selectionFGDs,
            icon: List,
            permission: "selection",
          },
          {
            label: "All Rosters",
            path: ROUTES.selectionRosters,
            icon: List,
            permission: "selection",
          },
          {
            label: "Phone Calls",
            path: ROUTES.selectionPhoneCalls,
            icon: List,
            permission: "selection",
          },
          {
            label: "Reassign / Assign Participants",
            path: ROUTES.selectionReassign,
            icon: List,
            permission: "selection",
          },
        ],
    },
    {
      label: "Enrollment",
      path: ROUTES.enrollmentProgress,
      icon: List,
      permission: "enrollment",
      children: [
        {
          label: "Participant Progress",
          path: ROUTES.enrollmentProgress,
          icon: List,
          permission: "enrollment",
        },
        {
          label: "Batches",
          path: ROUTES.enrollmentBatches,
          icon: List,
          permission: "batchManage",
        },
        {
          label: "Bulk Status Update",
          path: ROUTES.enrollmentBulkUpdate,
          icon: List,
          permission: "enrollmentUpdate",
        },
      ],
    },
    {
      label: "Classroom",
      path: ROUTES.adminClassroom,
      icon: List,
      permission: "classroomManage",
    },
    {
      label: "Graduation",
      path: "/admin/participants/graduation",
      icon: List,
      permission: "graduation",
      disabled: true,
    },
  ],
  },

  {
    label: "Projects",
    path: ROUTES.projects,
    icon: Rocket,
    permission: "projects",
    disabled: true,
  },

  {
    label: "Reports",
    path: ROUTES.reports,
    icon: BarChart3,
    permission: "reports",
    children: [
      {
        label: "Custom Report",
        path: "/admin/reports/custom",
        icon: List,
        permission: "reports",
      },
    ],
  },

  {
    label: "Champions",
    path: ROUTES.champions,
    icon: Trophy,
    permission: "champions",
    children: [
      {
        label: "All Champions",
        path: ROUTES.champions,
        icon: List,
        permission: "champions",
      },
      {
        label: "Selection Committee",
        path: ROUTES.selectionCommittee,
        icon: List,
        permission: "champions",
      },
      {
        label: "Facilitator",
        path: `${ROUTES.champions}?role=facilitator`,
        icon: List,
        permission: "champions",
      },
      {
        label: "Co-Facilitator",
        path: `${ROUTES.champions}?role=co_facilitator`,
        icon: List,
        permission: "champions",
      },
      {
        label: "Mentor",
        path: `${ROUTES.champions}?role=mentor`,
        icon: List,
        permission: "champions",
      },
      {
        label: "YCN",
        path: `${ROUTES.champions}?role=ycn`,
        icon: List,
        permission: "champions",
      },
    ],
  },

  {
    label: "Users",
    path: "/admin/users",
    icon: Users,
    permission: "users",
  },

  {
    label: "Database",
    path: ROUTES.database,
    icon: Database,
    permission: "database",
  },

  {
    label: "Settings",
    path: ROUTES.settings,
    icon: Settings,
    permission: "settings",
    disabled: true,
  },
];
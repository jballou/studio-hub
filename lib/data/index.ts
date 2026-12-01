import { mockRepo } from "./mock";
import { switchRepo } from "./preview";
import { apiRepo } from "./reviewApi";
import { isJira as realMode } from "./mode";
import type { ReviewRepo } from "./repo";

// Swap for the Drizzle/Jira adapter once auth and DB land (Days 3-6).
export const repo: ReviewRepo = realMode ? switchRepo(apiRepo, mockRepo) : mockRepo;
export { mockControls } from "./mock";
import { isJira } from "./mode";
import { jiraProjects } from "./jira";
import { mockProjects } from "./projects";
import type { ProjectsRepo } from "./projects";

/** Mock demo data by default; real Jira when NEXT_PUBLIC_DATA_SOURCE=jira. */
export const projectsRepo: ProjectsRepo = isJira ? switchRepo(jiraProjects, mockProjects) : mockProjects;
export { isJira };

export { peopleRepo, knownPeople } from "./people";
export { blocksRepo } from "./blocks";
export { favoritesRepo } from "./favorites";
export { flowRepo } from "./flow";
export type { FlowVersion } from "./flow";
export { tasksRepo } from "./tasks";
export type { TaskDraft, TasksState } from "./tasks";
export { googleRepo, GoogleUnavailable } from "./google";
export type { GoogleStatus } from "./google";
export { activityRepo } from "./activity";
export type { ActivityItem } from "./activity";
export { figmaRepo } from "./figma";
export type { FramesResult } from "./figma";
export { settingsRepo } from "./settings";
export { notificationsRepo } from "./notifications";
export type { Inbox } from "./notifications";
export { teamRepo } from "./team";
export { meRepo } from "./me";
export type { InterviewState, InterviewTurn } from "./me";
export { draftsRepo, draftHref, DRAFT_ROUTES } from "./drafts";
export type { Draft } from "./drafts";

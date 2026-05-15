/**
 * Projects Agent — Persists UI projects (with versions + messages) to Blob.
 *
 * Actions:
 *   - list: Get all projects (metadata only, no versions/messages)
 *   - get: Get full project by id
 *   - save: Create or update a project
 *   - delete: Delete a project
 */
import { getStore } from '@edgeone/pages-blob';

const STORE_NAME = 'ui-projects';
const KEY_PREFIX = 'proj-';

function getProjectStore() {
    const projectId = process.env.BLOB_PROJECT_ID;
    const token = process.env.BLOB_TOKEN;
    if (projectId && token) {
        return getStore({ name: STORE_NAME, projectId, token });
    }
    return getStore(STORE_NAME);
}

function json(data: unknown, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: { 'Content-Type': 'application/json; charset=UTF-8' },
    });
}

export async function onRequest(context: any) {
    const { request } = context;
    const body = request?.body ?? {};
    const { action } = body;

    try {
        const store = getProjectStore();

        switch (action) {
            case 'list': {
                const result = await store.list({ prefix: KEY_PREFIX });
                const projects: Array<{ id: string; name: string; createdAt: string; updatedAt: string; versionCount: number }> = [];
                for (const item of (result as any).blobs || []) {
                    try {
                        const data = await store.get(item.key, { type: 'json' }) as any;
                        if (data) {
                            projects.push({
                                id: data.id,
                                name: data.name,
                                createdAt: data.createdAt,
                                updatedAt: data.updatedAt,
                                versionCount: data.versions?.length || 0,
                            });
                        }
                    } catch {}
                }
                projects.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
                return json({ projects });
            }

            case 'get': {
                const { id } = body;
                if (!id) return json({ error: 'Missing id' }, 400);
                const data = await store.get(`${KEY_PREFIX}${id}`, { type: 'json' });
                if (!data) return json({ error: 'Project not found' }, 404);
                return json({ project: data });
            }

            case 'save': {
                const { project } = body;
                if (!project?.id) return json({ error: 'Missing project data' }, 400);
                project.updatedAt = new Date().toISOString();
                await store.setJSON(`${KEY_PREFIX}${project.id}`, project);
                return json({ success: true, id: project.id });
            }

            case 'delete': {
                const { id } = body;
                if (!id) return json({ error: 'Missing id' }, 400);
                await store.delete(`${KEY_PREFIX}${id}`);
                return json({ success: true });
            }

            default:
                return json({ error: 'Unknown action. Use: list, get, save, delete' }, 400);
        }
    } catch (e) {
        console.error('[projects]', (e as Error).message);
        return json({ error: (e as Error).message }, 500);
    }
}

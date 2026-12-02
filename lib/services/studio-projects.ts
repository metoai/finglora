export interface StudioMessage {
  id: string;
  sender: 'user' | 'gemini';
  text: string;
  timestamp: string;
  appliedDesignTitle?: string;
  imageUrl?: string;
}

export interface StudioProjectSummary {
  owner: string;
  id: string;
  title: string;
  updatedAt: number;
}

export interface StudioProject extends StudioProjectSummary {
  bareHand: string;
  startingLook: string | null;
  messages: StudioMessage[];
}

let connection: Promise<IDBDatabase> | undefined;

function openProjects(): Promise<IDBDatabase> {
  if (!connection) {
    connection = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('finglora-studio', 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        db.createObjectStore('projects', { keyPath: ['owner', 'id'] });
        db.createObjectStore('summaries', { keyPath: ['owner', 'id'] }).createIndex('owner', 'owner');
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); connection = undefined; };
        resolve(db);
      };
      request.onerror = () => reject(request.error);
    }).catch((error) => {
      connection = undefined;
      throw error;
    });
  }
  return connection;
}

export async function saveStudioProject(project: StudioProject): Promise<void> {
  const db = await openProjects();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['projects', 'summaries'], 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    tx.objectStore('projects').put(project);
    const { owner, id, title, updatedAt } = project;
    tx.objectStore('summaries').put({ owner, id, title, updatedAt });
  });
}

export async function listStudioProjects(owner: string): Promise<StudioProjectSummary[]> {
  const db = await openProjects();
  return new Promise((resolve, reject) => {
    const request = db.transaction('summaries').objectStore('summaries').index('owner').getAll(owner);
    request.onsuccess = () => resolve(request.result.sort((a, b) => b.updatedAt - a.updatedAt));
    request.onerror = () => reject(request.error);
  });
}

export async function loadStudioProject(owner: string, id: string): Promise<StudioProject | undefined> {
  const db = await openProjects();
  return new Promise((resolve, reject) => {
    const request = db.transaction('projects').objectStore('projects').get([owner, id]);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

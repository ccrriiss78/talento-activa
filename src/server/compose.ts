import { Hono } from 'hono';
import { createApp } from '../controller/app';
import { createHealthRoutes } from '../controller/health';
import { createAudit } from '../model/audit';
import { createCompanyModel } from '../model/company';
import type { Db } from '../model/db';
import { createEditionModel } from '../model/edition';
import { createEmailVerificationModel } from '../model/email-verification';
import { createProjectModel } from '../model/project';
import { createSessionModel } from '../model/session';
import { createStudentConsentModel } from '../model/student-consent';
import { createStudentForgetModel } from '../model/student-forget';
import { withFileCleanup } from '../model/student-forget-files';
import type { Storage } from '../model/storage';
import { createStudentProfileModel } from '../model/student-profile';
import { createStudentStatusModel } from '../model/student-status';
import { createStudentModel } from '../model/student';
import { createTaxonomyModel } from '../model/taxonomy';
import { createUploadModel } from '../model/uploads';
import { conFirmaValidada } from '../model/firma-archivo';
import { createUserModel } from '../model/user';
import { createVerificationSender, type Mailer } from '../model/verification-mailer';

export interface ComposeOptions {
  db: Db;
  mailer: Mailer;
  /** Almacenamiento de ficheros; si se da, el olvido también borra los ficheros del alumno. */
  storage?: Storage;
  config: { production: boolean; baseUrl: string };
}

/** Compone la app con sus dependencias reales (modelos sobre `db`, mailer inyectado). */
export function composeApp({ db, mailer, storage, config }: ComposeOptions) {
  const audit = createAudit(db);
  const users = createUserModel(db, audit);
  const verification = createEmailVerificationModel(db, { audit });
  const skills = createTaxonomyModel(db, audit, 'skill');
  const languages = createTaxonomyModel(db, audit, 'language');

  const forgetter = createStudentForgetModel(db, audit);

  const api = createApp({
    sessions: createSessionModel(db, { audit }),
    cookie: { production: config.production },
    users,
    verification,
    verificationSender: createVerificationSender({ verification, mailer, baseUrl: config.baseUrl }),
    editions: createEditionModel(db, audit),
    companies: createCompanyModel(db, audit, users),
    students: createStudentModel(db, audit, users),
    profile: createStudentProfileModel(db, audit),
    status: createStudentStatusModel(db, audit),
    consent: createStudentConsentModel(db, audit),
    forgetter: storage ? withFileCleanup(forgetter, db, storage) : forgetter,
    projects: createProjectModel(db, audit),
    uploads: storage ? conFirmaValidada(createUploadModel(db, audit, storage)) : undefined,
    skills,
    languages,
    studentSkills: skills,
    studentLanguages: languages,
  });

  const app = new Hono();
  app.route('/api', createHealthRoutes({ db }));
  app.route('/', api);
  return app;
}

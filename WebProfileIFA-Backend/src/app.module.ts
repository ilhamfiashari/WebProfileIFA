import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { PostsModule } from './posts/posts.module';
import { ProjectsModule } from './projects/projects.module';
import { ContactModule } from './contact/contact.module';
import { AuthModule } from './auth/auth.module';
import { EducationModule } from './education/education.module';
import { SkillsModule } from './skills/skills.module';
import { ExperienceModule } from './experience/experience.module';
import { CoursesModule } from './courses/courses.module';
import { RolesModule } from './roles/roles.module';
import { BackupModule } from './backup/backup.module';
import { CertificationsModule } from './certifications/certifications.module';
import { ScheduleActivitiesModule } from './schedule-activities/schedule-activities.module';
import { VisitorsModule } from './visitors/visitors.module';
import { CourseMaterialsModule } from './course-materials/course-materials.module';
import { SiteUsersModule } from './site-users/site-users.module';
import { UploadsModule } from './uploads/uploads.module';
import { ThesisStudentsModule } from './thesis-students/thesis-students.module';
import { FeedbackReportsModule } from './feedback-reports/feedback-reports.module';
import { SiteSettingsModule } from './site-settings/site-settings.module';
import { PlagiarismChecksModule } from './plagiarism-checks/plagiarism-checks.module';
import { CategoriesModule } from './categories/categories.module';
import { TagsModule } from './tags/tags.module';
import { CommentsModule } from './comments/comments.module';
import { SeoModule } from './seo/seo.module';
import { UserAccountModule } from './user-account/user-account.module';
import { AdminSecurityModule } from './admin-security/admin-security.module';
import { ActivityLogModule } from './activity-log/activity-log.module';
import { MediaModule } from './media/media.module';
import { AnnouncementsModule } from './announcements/announcements.module';
import { TranslationsModule } from './translations/translations.module';
import { PerwalianModule } from './perwalian/perwalian.module';
import { PerwalianChatbotModule } from './perwalian-chatbot/perwalian-chatbot.module';
import { QualityChatbotModule } from './quality-chatbot/quality-chatbot.module';

@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }]),
    ScheduleModule.forRoot(),
    PrismaModule,
    AuthModule,
    PostsModule,
    ProjectsModule,
    ContactModule,
    EducationModule,
    SkillsModule,
    ExperienceModule,
    CoursesModule,
    RolesModule,
    BackupModule,
    CertificationsModule,
    ScheduleActivitiesModule,
    VisitorsModule,
    CourseMaterialsModule,
    SiteUsersModule,
    UploadsModule,
    ThesisStudentsModule,
    FeedbackReportsModule,
    SiteSettingsModule,
    PlagiarismChecksModule,
    CategoriesModule,
    TagsModule,
    CommentsModule,
    SeoModule,
    UserAccountModule,
    AdminSecurityModule,
    TranslationsModule,
    ActivityLogModule,
    MediaModule,
    AnnouncementsModule,
    PerwalianModule,
    PerwalianChatbotModule,
    QualityChatbotModule,
  ],
  controllers: [AppController],
  providers: [AppService, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}

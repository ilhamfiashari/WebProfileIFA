import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { PostsModule } from './posts/posts.module';
import { ProjectsModule } from './projects/projects.module';
import { ContactModule } from './contact/contact.module';

@Module({
  imports: [PrismaModule, PostsModule, ProjectsModule, ContactModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

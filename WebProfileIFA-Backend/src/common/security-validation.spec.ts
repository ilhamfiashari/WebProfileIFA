import { validate } from 'class-validator';
import { CreatePostDto } from '../posts/dto/create-post.dto';
import { CreateProjectDto } from '../projects/dto/create-project.dto';

describe('public-content security validation', () => {
  it('rejects script schemes in public project links', async () => {
    const dto = Object.assign(new CreateProjectDto(), {
      slug: 'safe-project',
      title: 'Safe project',
      summary: 'Summary',
      content: 'Content',
      link: 'javascript:alert(1)',
    });

    const errors = await validate(dto);
    expect(errors.some((error) => error.property === 'link')).toBe(true);
  });

  it('rejects data URLs and malformed post slugs', async () => {
    const dto = Object.assign(new CreatePostDto(), {
      slug: '../admin',
      title: 'Post',
      summary: 'Summary',
      content: 'Content',
      image: 'data:image/svg+xml,<svg onload=alert(1)>',
    });

    const errors = await validate(dto);
    expect(errors.some((error) => error.property === 'slug')).toBe(true);
    expect(errors.some((error) => error.property === 'image')).toBe(true);
  });
});

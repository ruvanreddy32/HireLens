import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  FileTypeValidator,
  Get,
  Header,
  MaxFileSizeValidator,
  Param,
  ParseFilePipe,
  Patch,
  Post,
  Put,
  Req,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  addCandidateNoteSchema,
  AddCandidateNoteInput,
  applicationIdParamSchema,
  ApplicationIdParamInput,
  applicationParamsInput,
  applicationParamsSchema,
  applicationStatusInput,
  applicationStatusSchema,
  createJob,
  createJobInput,
  jobIdInput,
  jobIdSchema,
  noteParamsSchema,
  NoteParamsInput,
  updateJobInput,
  updateJobSchema,
  withdrawApplicationSchema,
  WithdrawApplicationInput,
} from '@hirelens/contracts';
import { JobsService } from './jobs.service';
import { AuthenticatedRequest } from 'src/auth/interfaces/authenticated-request.interface';
import { ZodValidationPipe } from 'src/common/pipes/zod-validator.pipe';
import { RolesGuard } from 'src/auth/guards/roles.guard';
import { Roles } from 'src/auth/decorators/roles.decorator';
import { JwtAuthGuard } from 'src/auth/guards/jwt-auth.guard';
import { FileInterceptor } from '@nestjs/platform-express';

@Controller('jobs')
export class JobsController {
  constructor(private readonly jobsService: JobsService) { }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('RECRUITER')
  async createJob(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(createJob)) body: createJobInput,
  ) {
    return this.jobsService.createJob(req.user.userId, body);
  }

  @Get('recruiter/jobs')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('RECRUITER')
  async getRecruiterJobs(@Req() req: AuthenticatedRequest) {
    return this.jobsService.getRecruiterJobs(req.user.userId);
  }

  @Get('applications/me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('JOB_SEEKER')
  async getMyApplications(@Req() req: AuthenticatedRequest) {
    return await this.jobsService.getMyApplications(req.user.userId);
  }

  @Patch('applications/:applicationId/withdraw')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('JOB_SEEKER')
  async withdrawApplication(
    @Req() req: AuthenticatedRequest,
    @Param(new ZodValidationPipe(applicationIdParamSchema))
    params: ApplicationIdParamInput,
    @Body(new ZodValidationPipe(withdrawApplicationSchema))
    body: WithdrawApplicationInput,
  ) {
    return this.jobsService.withdrawApplication(
      params.applicationId,
      req.user.userId,
      body?.reason,
    );
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('JOB_SEEKER')
  async getActiveJobs(@Req() req: AuthenticatedRequest) {
    return this.jobsService.getActiveJobs(req.user.userId);
  }

  @Get(':jobId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('JOB_SEEKER', 'RECRUITER')
  async getJob(
    @Req() req: AuthenticatedRequest,
    @Param(new ZodValidationPipe(jobIdSchema)) params: jobIdInput,
  ) {
    return this.jobsService.getJob(params.jobId, req.user);
  }

  @Put(':jobId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('RECRUITER')
  async updateJob(
    @Req() req: AuthenticatedRequest,
    @Param(new ZodValidationPipe(jobIdSchema)) params: jobIdInput,
    @Body(new ZodValidationPipe(updateJobSchema)) body: updateJobInput,
  ) {
    return this.jobsService.updateJob(params.jobId, req.user.userId, body);
  }

  @Delete(':jobId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('RECRUITER')
  async deleteJob(
    @Req() req: AuthenticatedRequest,
    @Param(new ZodValidationPipe(jobIdSchema)) params: jobIdInput,
  ) {
    return this.jobsService.deleteJob(params.jobId, req.user.userId);
  }

  @Post(':jobId/apply')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('JOB_SEEKER')
  @UseInterceptors(FileInterceptor('resume'))
  async applyToJob(
    @Req() req: AuthenticatedRequest,
    @Param(new ZodValidationPipe(jobIdSchema)) params: jobIdInput,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({
            maxSize: 5 * 1024 * 1024,
            message: 'File size should not be greater than 5MB',
          }),
          new FileTypeValidator({
            fileType: 'application/pdf',
          }),
        ],
        fileIsRequired: false,
      }),
    )
    file?: Express.Multer.File,
    @Body('resumeId') resumeId?: string,
  ) {
    if (!file && !resumeId) {
      throw new BadRequestException(
        'Either a resume file or resumeId is required',
      );
    }
    return this.jobsService.applyToJob(
      params.jobId,
      req.user.userId,
      file,
      resumeId,
    );
  }

  @Get(':jobId/ranking')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('RECRUITER')
  getJobRanking(
    @Req() req: AuthenticatedRequest,
    @Param(new ZodValidationPipe(jobIdSchema)) params: jobIdInput,
  ) {
    return this.jobsService.getJobRanking(params.jobId, req.user.userId);
  }

  @Get(':jobId/applications')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('RECRUITER')
  async getJobApplications(
    @Req() req: AuthenticatedRequest,
    @Param(new ZodValidationPipe(jobIdSchema)) params: jobIdInput,
  ) {
    return await this.jobsService.getJobApplications(
      params.jobId,
      req.user.userId,
    );
  }

  @Get(':jobId/applications/:applicationId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('RECRUITER')
  async getApplicationById(
    @Req() req: AuthenticatedRequest,
    @Param(new ZodValidationPipe(applicationParamsSchema))
    params: applicationParamsInput,
  ) {
    return this.jobsService.getApplicationById(
      req.user.userId,
      params.jobId,
      params.applicationId,
    );
  }

  @Patch(':jobId/applications/:applicationId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('RECRUITER')
  async changeStatus(
    @Req() req: AuthenticatedRequest,
    @Param(new ZodValidationPipe(applicationParamsSchema))
    params: applicationParamsInput,
    @Body(new ZodValidationPipe(applicationStatusSchema))
    body: applicationStatusInput,
  ) {
    return await this.jobsService.changeStatus(
      params.jobId,
      params.applicationId,
      body.status,
      req.user.userId,
    );
  }

  /**
   * Stream the original application resume for recruiter preview.
   */
  @Get(':jobId/applications/:applicationId/resume')
  @Header('Cache-Control', 'private, no-store')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('RECRUITER')
  async getApplicationResume(
    @Req() req: AuthenticatedRequest,
    @Param(new ZodValidationPipe(applicationParamsSchema))
    params: applicationParamsInput,
  ) {
    const stream = await this.jobsService.getApplicationResume(
      params.jobId,
      params.applicationId,
      req.user.userId,
    );

    return new StreamableFile(stream, {
      type: 'application/pdf',
      disposition: 'inline',
    });
  }

  /**
   * Candidate Notes
   */
  @Post(':jobId/applications/:applicationId/notes')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('RECRUITER')
  async addNote(
    @Req() req: AuthenticatedRequest,
    @Param(new ZodValidationPipe(applicationParamsSchema))
    params: applicationParamsInput,
    @Body(new ZodValidationPipe(addCandidateNoteSchema))
    body: AddCandidateNoteInput,
  ) {
    return this.jobsService.addCandidateNote(
      params.jobId,
      params.applicationId,
      req.user.userId,
      body.noteText,
    );
  }

  @Get(':jobId/applications/:applicationId/notes')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('RECRUITER')
  async getNotes(
    @Req() req: AuthenticatedRequest,
    @Param(new ZodValidationPipe(applicationParamsSchema))
    params: applicationParamsInput,
  ) {
    return this.jobsService.getCandidateNotes(
      params.jobId,
      params.applicationId,
      req.user.userId,
    );
  }

  @Delete(':jobId/applications/:applicationId/notes/:noteId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('RECRUITER')
  async deleteNote(
    @Req() req: AuthenticatedRequest,
    @Param(new ZodValidationPipe(noteParamsSchema)) params: NoteParamsInput,
  ) {
    return this.jobsService.deleteCandidateNote(
      params.jobId,
      params.applicationId,
      params.noteId,
      req.user.userId,
    );
  }
}

import swaggerJsdoc from 'swagger-jsdoc';

export const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'Manage Your Gym API',
      version: '1.0.0',
      description:
        'Multi-tenant Gym Management CRM SaaS Platform REST API documentation.',
    },
    servers: [{ url: '/api' }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
        cookieAuth: {
          type: 'apiKey',
          in: 'cookie',
          name: 'accessToken',
        },
      },
    },
    paths: {
      '/health': { get: { summary: 'API Health Check', responses: { '200': { description: 'OK' } } } },
      '/auth/register': { post: { summary: 'Register new gym and owner', responses: { '201': { description: 'Created' } } } },
      '/auth/login': { post: { summary: 'Login user', responses: { '200': { description: 'OK' } } } },
      '/auth/me': { get: { summary: 'Get authenticated profile & tenant', responses: { '200': { description: 'OK' } } } },
      '/dashboard/overview': { get: { summary: 'Get dashboard KPIs, charts & sections', responses: { '200': { description: 'OK' } } } },
      '/members': { get: { summary: 'List members', responses: { '200': { description: 'OK' } } }, post: { summary: 'Register member', responses: { '201': { description: 'Created' } } } },
      '/plans': { get: { summary: 'List membership plans', responses: { '200': { description: 'OK' } } }, post: { summary: 'Create membership plan', responses: { '201': { description: 'Created' } } } },
      '/memberships/assign': { post: { summary: 'Assign, renew, upgrade or downgrade membership', responses: { '201': { description: 'Created' } } } },
      '/attendance/check-in': { post: { summary: 'Check in member (search or QR)', responses: { '201': { description: 'Checked in' } } } },
      '/attendance/check-out': { post: { summary: 'Check out member', responses: { '200': { description: 'Checked out' } } } },
      '/payments': { get: { summary: 'List payments', responses: { '200': { description: 'OK' } } }, post: { summary: 'Record payment', responses: { '201': { description: 'Created' } } } },
      '/expenses': { get: { summary: 'List expenses', responses: { '200': { description: 'OK' } } }, post: { summary: 'Create expense', responses: { '201': { description: 'Created' } } } },
      '/enquiries': { get: { summary: 'List enquiries', responses: { '200': { description: 'OK' } } }, post: { summary: 'Create enquiry', responses: { '201': { description: 'Created' } } } },
      '/notifications': { get: { summary: 'List notifications', responses: { '200': { description: 'OK' } } } },
      '/staff': { get: { summary: 'List staff accounts', responses: { '200': { description: 'OK' } } } },
      '/trainers': { get: { summary: 'List trainers', responses: { '200': { description: 'OK' } } } },
      '/fitness/workouts': { get: { summary: 'List workout plans', responses: { '200': { description: 'OK' } } } },
      '/fitness/body-progress': { get: { summary: 'List body progress entries', responses: { '200': { description: 'OK' } } } },
      '/reports/{type}': { get: { summary: 'Generate or export business report', responses: { '200': { description: 'OK' } } } },
      '/settings': { get: { summary: 'Get gym settings', responses: { '200': { description: 'OK' } } } },
      '/audit-logs': { get: { summary: 'List audit logs', responses: { '200': { description: 'OK' } } } },
    },
  },
  apis: [],
});

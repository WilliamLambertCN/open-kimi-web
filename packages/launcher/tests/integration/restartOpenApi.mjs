export const restartOpenApi = {
  paths: { '/api/v1/shutdown': { post: {
    parameters: [{ in: 'query', name: 'if_idle', schema: { type: 'string', enum: ['true', 'false'] } }],
  } } },
};

const authAPI = {
  login: async credentials => {
    // Giả lập delay của API call
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Kiểm tra credentials đơn giản
    if (
      credentials.email === 'test@gmail.com' &&
      credentials.password === '123456'
    ) {
      return {
        data: {
          id: 1,
          email: 'test@gmail.com',
          name: 'Test User',
          token: 'fake-jwt-token-xyz123',
          role: 'user',
        },
      };
    }

    // Giả lập lỗi đăng nhập
    throw {
      response: {
        data: {
          message: 'Invalid email or password',
        },
      },
    };
  },
};

export default authAPI;

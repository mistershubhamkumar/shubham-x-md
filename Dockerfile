FROM quay.io/lyfe00011/md:beta
RUN git clone https://github.com/mistershubhamkumar/shubham-x-md.git /root/ShubhamMdLite/
WORKDIR /root/ShubhamMdLite/
RUN yarn install
CMD ["npm", "start"]
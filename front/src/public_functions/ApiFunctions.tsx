const ApiUrlRoot = '/';

export async function apiGet(url: string, localToken: string | null) {

   if (!localToken) {
      window.location.reload();
   }

   try {
      const myHeaders = {
         "Authorization": "Bearer "+ localToken ,
         'Content-Type': 'application/json',
      };

      const response = await fetch(ApiUrlRoot + url, {
         method: 'GET',
         headers: myHeaders,
         redirect: 'follow'
      });

      if (!response.ok) {
         console.log(response);
         if (response.status === 401) {
            localStorage.removeItem('token');
            window.location.reload();
         }
      } else {
         const json = await response.json();
         return json;
      }

   } catch (error) {
      console.error('權限失效', error);
      alert('API請求失敗');
   }
};

export async function apiPost(url: string, localToken: string | null, myBody: any) {
   if (!localToken) {
      window.location.reload();
   }

   try {
      const myHeaders = {
         "Authorization": "Bearer " + localToken,
         'Content-Type': 'application/json',
      };

      const response = await fetch(ApiUrlRoot + url, {
            method: 'POST',
            headers: myHeaders,
            body: JSON.stringify(myBody),
            redirect: 'follow',
      });

      if (!response.ok) {
         if (response.status === 401) {
            localStorage.removeItem('token');
            window.location.reload();
         }
      } else {
         const json = await response.json();
         return json;
      }

   } catch (error) {
      console.error('權限失效', error);
   }
};

export async function apiPut(url: string, localToken: string | null, myBody: any) {
   if (!localToken) {
      window.location.reload();
   }

   try {
      const myHeaders = {
         'Authorization': 'Bearer ' + localToken,
         'Content-Type': 'application/json',
      };

      const response = await fetch(ApiUrlRoot + url, {
         method: 'PUT',
         headers: myHeaders,
         body: JSON.stringify(myBody),
         redirect: 'follow',
      });

      if (!response.ok) {
         if (response.status === 401) {
            localStorage.removeItem('token');
            window.location.reload();
         }
      } else {
         const json = await response.json();
         return json;
      }

   } catch (error) {
      console.error('權限失效', error);
   }
};

export async function apiDelete(url: string, localToken: string | null) {
   if (!localToken) {
      window.location.reload();
   }

   try {
      const myHeaders = {
         "Authorization": "Bearer " + localToken,
         'Content-Type': 'application/json',
      };

      const response = await fetch(ApiUrlRoot + url, {
         method: 'DELETE',
         headers: myHeaders,
         redirect: 'follow',
      });

      if (!response.ok) {
         if (response.status === 401) {
            localStorage.removeItem('token');
            window.location.reload();
         }
      } else {
         const json = await response.json();
         return json;
      }

   } catch (error) {
      console.error('權限失效', error);
   }
};

export async function signIn (url: string, username: string, password: string) {

   const urlencoded = new URLSearchParams();

   urlencoded.append( "username", username );
   urlencoded.append( "password", password );

   try {
      const resp = await fetch(ApiUrlRoot + url, {
         method:'POST',
         headers: {
            "Content-Type":"application/x-www-form-urlencoded"
         },
         body: urlencoded,
         redirect: 'follow'
      });

      if (!resp.ok) {
         return 'fail';
      }

      const data= await resp.json();

      const token = data.access_token;

      if (token) {
         localStorage.setItem( 'token', token );
         return 'ok';
      }
   } catch (error) {
      console.error('權限失效', error);
      alert('API請求失敗');
   }
}

export async function apiGetNoAuth(url: string) {

   try {
      const myHeaders = {
         'Content-Type': 'application/json',
      };

      const response = await fetch(ApiUrlRoot + url, {
         method: 'GET',
         headers: myHeaders,
         redirect: 'follow'
      });

      if (response.ok) {
         const json = await response.json();
         return json;
      } else {
         console.log('response not ok');
      }

   } catch (error) {
      console.error('取得失敗', error);
   }
};

export const apiDownload = async (url: string, localToken: string | null) => {

   try {
      const response = await fetch(ApiUrlRoot + url, {
         headers: {
            "Authorization": "Bearer " +localToken,
            "content-type": "application/octet-stream",
         },
      });

      if (!response.ok) {
         if (response.status === 401) {
            localStorage.removeItem('token');
            window.location.reload();
         }
      }

      const blob = await response.blob();

      const blobURL = window.URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.href = blobURL;
      link.setAttribute('download', 'data.json');
      document.body.appendChild(link);
      link.click();
      link.remove();

   }  catch (error) {
      console.error('There was a problem with the fetch operation: ', error);
   }
 };

 export async function apiUploadStatic(url: string, myBody: FormData) {
   const token = localStorage.getItem('token');
   if (!token) return;

   try {
      const response = await fetch(ApiUrlRoot + url, {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
            body: myBody,
      });

      if (!response.ok) {
         alert('上傳失敗');
      } else {
         const json = await response.json();
         return json;
      }

   } catch (error) {
      alert('API請求失敗');
   }
};
